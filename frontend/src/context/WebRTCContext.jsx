import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { SocketContext } from './SocketContext';

export const WebRTCContext = createContext();

export const WebRTCProvider = ({ children }) => {
    const { socket } = useContext(SocketContext);

    // State for UI Tracking
    const [incomingRequest, setIncomingRequest] = useState(null);
    const [transferStatus, setTransferStatus] = useState(null); // 'preparing', 'sending', 'receiving', 'completed', 'failed'
    const [progress, setProgress] = useState(0); // 0-100
    const [transferSpeed, setTransferSpeed] = useState(0); // bytes/sec

    // Refs to hold active WebRTC instances without triggering re-renders constantly
    const peerConnectionRef = useRef(null);
    const dataChannelRef = useRef(null);

    // Refs for tracking progress math
    const fileBufferRef = useRef([]); // holds chunks receiving
    const currentFileNameRef = useRef('');
    const currentFileSizeRef = useRef(0);
    const receivedSizeRef = useRef(0);
    const startTimeRef = useRef(0);

    // Free Google STUN Servers
    const configuration = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
        ]
    };

    // 1. Initial Socket Listeners
    useEffect(() => {
        if (!socket) return;

        // A user wants to send us a file
        socket.on('incoming-transfer-request', (data) => {
            // data = { senderId, senderName, senderPeerId, fileInfo {name, size, type} }
            setIncomingRequest(data);
        });

        // Receiver accepted our request
        socket.on('transfer-accepted', async ({ receiverPeerId }) => {
            setTransferStatus('preparing');
            await createOffer(receiverPeerId);
        });

        // Receiver rejected our request
        socket.on('transfer-rejected', ({ reason }) => {
            setTransferStatus('rejected');
            setTimeout(() => setTransferStatus(null), 3000);
            cleanupWebRTC();
        });

        // Received an Offer (Receiver side)
        socket.on('webrtc-offer', async ({ senderPeerId, offer }) => {
            await handleOffer(senderPeerId, offer);
        });

        // Received an Answer (Sender side)
        socket.on('webrtc-answer', async ({ receiverPeerId, answer }) => {
            await handleAnswer(answer);
        });

        // Received ICE Candidate
        socket.on('ice-candidate', async ({ peerId, candidate }) => {
            if (peerConnectionRef.current) {
                try {
                    await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (e) {
                    console.error('Error adding ICE candidate', e);
                }
            }
        });

        return () => {
            socket.off('incoming-transfer-request');
            socket.off('transfer-accepted');
            socket.off('transfer-rejected');
            socket.off('webrtc-offer');
            socket.off('webrtc-answer');
            socket.off('ice-candidate');
        };
    }, [socket]);

    // Core WebRTC Setup Logic
    const createPeerConnection = (targetPeerId) => {
        const pc = new RTCPeerConnection(configuration);

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('ice-candidate', { targetPeerId, candidate: event.candidate });
            }
        };

        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
                setTransferStatus('failed');
                cleanupWebRTC();
            }
        };

        return pc;
    };

    // --- SENDER LOGIC ---

    // User clicked "Send" -> Emit socket event
    const initiateTransfer = (targetPeerId, fileInfo) => {
        // Save file metadata temporarily so we know what to send when accepted
        currentFileNameRef.current = fileInfo.name;
        currentFileSizeRef.current = fileInfo.size;

        socket.emit('transfer-request', { targetPeerId, fileInfo });
        setTransferStatus('waiting_for_approval');
    };

    // Start the actual P2P Offer after acceptance
    const createOffer = async (receiverPeerId) => {
        const pc = createPeerConnection(receiverPeerId);
        peerConnectionRef.current = pc;

        // Create Data Channel handles the file transfer
        const dc = pc.createDataChannel('fileTransfer', {
            ordered: true,
            maxRetransmits: 3
        });

        setupDataChannelEvents(dc);
        dataChannelRef.current = dc;

        const offer = await pc.createOffer();
        console.log("Local SDP Offer Created");
        await pc.setLocalDescription(offer);

        socket.emit('webrtc-offer', { targetPeerId: receiverPeerId, offer });
    };

    const handleAnswer = async (answer) => {
        const pc = peerConnectionRef.current;
        if (!pc) return;
        const remoteDesc = new RTCSessionDescription(answer);
        await pc.setRemoteDescription(remoteDesc);
    };

    // Start pushing file chunks to the Data Channel
    const sendFile = (file) => {
        const CHUNK_SIZE = 64 * 1024; // 64KB per chunk
        const dc = dataChannelRef.current;

        if (!dc || dc.readyState !== 'open') {
            console.error('Data Channel not open yet');
            return;
        }

        setTransferStatus('sending');
        startTimeRef.current = new Date().getTime();
        let offset = 0;

        // First, send metadata
        dc.send(JSON.stringify({
            type: 'metadata',
            name: file.name,
            size: file.size,
            fileType: file.type
        }));

        // Start reading file chunks using FileReader
        const reader = new FileReader();

        reader.onload = (e) => {
            // e.target.result is an ArrayBuffer
            dc.send(e.target.result);
            offset += e.target.result.byteLength;
            setProgress((offset / file.size) * 100);

            // Calculate Speed
            const elapsedS = (new Date().getTime() - startTimeRef.current) / 1000;
            setTransferSpeed(Math.round(offset / elapsedS)); // bytes/sec

            // Recursive chunking
            if (offset < file.size) {
                readSlice(offset);
            } else {
                console.log("File sent completely");
                dc.send(JSON.stringify({ type: 'EOF' })); // End of File marker
                setTransferStatus('completed');
                setTimeout(() => setTransferStatus(null), 3000);
            }
        };

        const readSlice = (o) => {
            const slice = file.slice(offset, o + CHUNK_SIZE);
            reader.readAsArrayBuffer(slice);
        };

        // Buffer check logic to avoid filling browser memory on fast local networks
        const sendChunkWithBufferHandling = () => {
            if (dc.bufferedAmount > dc.bufferedAmountLowThreshold) {
                dc.onbufferedamountlow = () => {
                    dc.onbufferedamountlow = null;
                    readSlice(offset);
                };
            } else {
                readSlice(offset);
            }
        };

        // Start the recursive send
        sendChunkWithBufferHandling();
    };

    // --- RECEIVER LOGIC ---

    const acceptRequest = () => {
        if (!incomingRequest) return;

        currentFileNameRef.current = incomingRequest.fileInfo.name;
        currentFileSizeRef.current = incomingRequest.fileInfo.size;

        socket.emit('transfer-accepted', { targetPeerId: incomingRequest.senderPeerId });
        setIncomingRequest(null);
        setTransferStatus('preparing');
    };

    const rejectRequest = () => {
        if (!incomingRequest) return;
        socket.emit('transfer-rejected', { targetPeerId: incomingRequest.senderPeerId });
        setIncomingRequest(null);
    };

    const handleOffer = async (senderPeerId, offer) => {
        const pc = createPeerConnection(senderPeerId);
        peerConnectionRef.current = pc;

        // Listen for sender creating the data channel
        pc.ondatachannel = (event) => {
            const dc = event.channel;
            dataChannelRef.current = dc;
            setupDataChannelEvents(dc);
        };

        const remoteDesc = new RTCSessionDescription(offer);
        await pc.setRemoteDescription(remoteDesc);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('webrtc-answer', { targetPeerId: senderPeerId, answer });
    };


    // --- SHARED DATA CHANNEL LOGIC ---

    const setupDataChannelEvents = (channel) => {
        channel.bufferedAmountLowThreshold = 64 * 1024 * 5; // 320KB internal buffer

        channel.onopen = () => {
            console.log("🚀 Data Channel is Open!");
        };

        channel.onclose = () => {
            console.log("Data Channel Closed");
        };

        channel.onmessage = (event) => {
            // Receiving end handles incoming data here
            if (typeof event.data === 'string') {
                const msg = JSON.parse(event.data);
                if (msg.type === 'metadata') {
                    console.log("Receiving file:", msg.name, "Size:", msg.size);
                    setTransferStatus('receiving');
                    startTimeRef.current = new Date().getTime();
                    fileBufferRef.current = [];
                    receivedSizeRef.current = 0;
                    currentFileNameRef.current = msg.name;
                    currentFileSizeRef.current = msg.size;
                }
                else if (msg.type === 'EOF') {
                    console.log("EOF Received. Saving file...");
                    saveReceivedFile(currentFileNameRef.current);
                }
            } else {
                // It's binary Chunk Data (ArrayBuffer or Blob depending on browser)
                fileBufferRef.current.push(event.data);
                receivedSizeRef.current += event.data.byteLength || event.data.size;

                setProgress((receivedSizeRef.current / currentFileSizeRef.current) * 100);

                const elapsedS = (new Date().getTime() - startTimeRef.current) / 1000;
                setTransferSpeed(Math.round(receivedSizeRef.current / elapsedS));
            }
        };
    };

    const saveReceivedFile = (filename) => {
        // Combine ArrayBuffers/Blobs
        const blob = new Blob(fileBufferRef.current);

        // Create an object URL and force download
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename || 'fastyshare_download';
        a.click();

        URL.revokeObjectURL(url);
        fileBufferRef.current = []; // clear huge ram buffer
        setTransferStatus('completed');
        setTimeout(() => setTransferStatus(null), 3000);
        cleanupWebRTC();
    };


    const cleanupWebRTC = () => {
        if (dataChannelRef.current) {
            dataChannelRef.current.close();
            dataChannelRef.current = null;
        }
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
            peerConnectionRef.current = null;
        }
        setTransferSpeed(0);
        setProgress(0);
    };


    return (
        <WebRTCContext.Provider value={{
            incomingRequest,
            transferStatus,
            progress,
            transferSpeed,
            initiateTransfer,
            acceptRequest,
            rejectRequest,
            sendFile
        }}>
            {children}
        </WebRTCContext.Provider>
    );
};

import { useState, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { WebRTCContext } from '../context/WebRTCContext';
import { Search, Loader2, File, Upload, CheckCircle, XCircle, Layers } from 'lucide-react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function Dashboard() {
    const { user, token, logout } = useContext(AuthContext);
    const { onlineUsers } = useContext(SocketContext);
    const {
        incomingRequest,
        transferStatus,
        progress,
        transferSpeed,
        initiateTransfer,
        acceptRequest,
        rejectRequest,
        sendFile
    } = useContext(WebRTCContext);

    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const fileInputRef = useRef(null);

    const handleSearch = async (e) => {
        const query = e.target.value;
        setSearchQuery(query);
        if (query.trim().length > 1) {
            try {
                const res = await axios.get(`${API_URL}/users/search?query=${encodeURIComponent(query)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setSearchResults(res.data);
            } catch (err) {
                console.error(err);
            }
        } else {
            setSearchResults([]);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file || !selectedUser) return;

        initiateTransfer(selectedUser.peerId, {
            name: file.name,
            size: file.size,
            type: file.type
        });

        // We wait for the 'preparing' status to actually send it through WebRTCContext
        // The WebRTCContext handles the wait, but we need a way to pass the actual File object
        // when ready.
        // Hacky but clean way: we just poll until status is 'preparing' then send.
        const checkInterval = setInterval(() => {
            // This is a simplified approach, in a real app we might pass the file to context earlier
            // Or trigger a specific function. For now we expose sendFile.
            // We will just let the user click "Start Sending" once approved.
        }, 500);
    };

    // Helper to trigger the actual send after approval
    const [pendingFile, setPendingFile] = useState(null);

    const onFileChange = (e) => {
        if (e.target.files[0]) {
            setPendingFile(e.target.files[0]);
            initiateTransfer(selectedUser.peerId, {
                name: e.target.files[0].name,
                size: e.target.files[0].size,
                type: e.target.files[0].type
            });
        }
    };

    const formatBytes = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="flex h-screen bg-neutral-950 text-white font-sans overflow-hidden">

            {/* Sidebar */}
            <div className="w-80 bg-neutral-900 border-r border-neutral-800 flex flex-col relative z-10">
                <div className="p-6 border-b border-neutral-800">
                    <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-400 to-blue-500 bg-clip-text text-transparent mb-1">
                        Fasty Share
                    </h1>
                    <p className="text-sm text-neutral-400">Logged in as <span className="text-white font-medium">{user?.username}</span></p>
                </div>

                <div className="p-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                        <input
                            type="text"
                            placeholder="Search users..."
                            value={searchQuery}
                            onChange={handleSearch}
                            className="w-full bg-neutral-800 border-neutral-700 border text-white rounded-xl pl-10 pr-4 py-2.5 text-sm placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 pt-0 space-y-2">
                    <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3 mt-2">
                        {searchQuery ? 'Search Results' : 'Online Users'}
                    </h3>

                    {(searchQuery ? searchResults : onlineUsers).map((u) => (
                        <div
                            key={u.id}
                            onClick={() => setSelectedUser(u)}
                            className={`flex items-center p-3 rounded-xl cursor-pointer transition-all ${selectedUser?.id === u.id ? 'bg-teal-500/10 border border-teal-500/30' : 'bg-neutral-800/50 border border-transparent hover:bg-neutral-800'}`}
                        >
                            <div className="relative mr-3">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-lg shadow-inner">
                                    {u.username.charAt(0).toUpperCase()}
                                </div>
                                {u.isOnline && (
                                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-neutral-900 rounded-full"></div>
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{u.username}</p>
                                <p className="text-xs text-neutral-400 truncate">{u.email}</p>
                            </div>
                        </div>
                    ))}

                    {!searchQuery && onlineUsers.length === 0 && (
                        <div className="text-center py-8 text-neutral-500 text-sm">
                            <p>No one is online right now.</p>
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-neutral-800">
                    <button
                        onClick={logout}
                        className="w-full py-2 px-4 rounded-xl bg-neutral-800 hover:bg-red-500/10 hover:text-red-400 text-neutral-300 font-medium transition-colors border border-neutral-700 hover:border-red-500/30 text-sm"
                    >
                        Log Out
                    </button>
                </div>
            </div>

            {/* Main Area */}
            <div className="flex-1 flex flex-col relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-teal-500/5 rounded-full blur-[100px] pointer-events-none"></div>

                {selectedUser ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 relative z-10">
                        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-4xl shadow-2xl mb-6 ring-4 ring-neutral-900">
                            {selectedUser.username.charAt(0).toUpperCase()}
                        </div>
                        <h2 className="text-3xl font-bold mb-2">{selectedUser.username}</h2>
                        <p className="text-neutral-400 mb-12 flex items-center gap-2">
                            {selectedUser.isOnline ? (
                                <><span className="w-2 h-2 rounded-full bg-green-500"></span> Online Now</>
                            ) : (
                                <><span className="w-2 h-2 rounded-full bg-neutral-600"></span> Offline</>
                            )}
                        </p>

                        <div className="w-full max-w-md bg-neutral-900/80 backdrop-blur-xl border border-neutral-800 rounded-3xl p-8 shadow-2xl text-center">

                            {!transferStatus && (
                                <>
                                    <input
                                        type="file"
                                        onChange={onFileChange}
                                        className="hidden"
                                        ref={fileInputRef}
                                    />
                                    <div
                                        onClick={() => selectedUser.isOnline && fileInputRef.current?.click()}
                                        className={`border-2 border-dashed rounded-2xl p-10 transition-all ${selectedUser.isOnline
                                            ? 'border-neutral-700 hover:border-teal-500/50 hover:bg-teal-500/5 cursor-pointer group'
                                            : 'border-neutral-800 bg-neutral-900/50 opacity-50 cursor-not-allowed'
                                            }`}
                                    >
                                        <div className="flex justify-center mb-4">
                                            <div className={`p-4 rounded-full ${selectedUser.isOnline ? 'bg-neutral-800 group-hover:bg-teal-500/10' : 'bg-neutral-800'}`}>
                                                <Upload className={`w-8 h-8 ${selectedUser.isOnline ? 'text-teal-400' : 'text-neutral-500'}`} />
                                            </div>
                                        </div>
                                        <h3 className="text-lg font-medium text-white mb-2">
                                            {selectedUser.isOnline ? 'Send a File' : 'User is Offline'}
                                        </h3>
                                        <p className="text-sm text-neutral-400 max-w-[200px] mx-auto">
                                            {selectedUser.isOnline ? 'Click to browse. P2P transfer is encrypted and direct.' : 'You can only send files to users currently online.'}
                                        </p>
                                    </div>
                                </>
                            )}

                            {transferStatus === 'waiting_for_approval' && (
                                <div className="py-8">
                                    <Loader2 className="w-12 h-12 text-teal-500 animate-spin mx-auto mb-4" />
                                    <h3 className="text-xl font-medium text-white">Waiting for approval...</h3>
                                    <p className="text-sm text-neutral-400 mt-2">Asking {selectedUser.username} to accept the file.</p>
                                </div>
                            )}

                            {transferStatus === 'preparing' && pendingFile && (
                                <div className="py-8 text-center animate-fade-in">
                                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-6 drop-shadow-[0_0_15px_rgba(34,197,94,0.4)]" />
                                    <h3 className="text-2xl font-bold text-white mb-2">Request Accepted!</h3>
                                    <p className="text-neutral-400 mb-8">{selectedUser.username} is ready to receive.</p>
                                    <button
                                        onClick={() => {
                                            sendFile(pendingFile);
                                            setPendingFile(null);
                                        }}
                                        className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-neutral-950 font-bold text-lg rounded-xl px-4 py-4 transition-all shadow-lg shadow-teal-500/20 transform hover:scale-[1.02]"
                                    >
                                        Start Transfer Now
                                    </button>
                                </div>
                            )}

                            {/* Progress UI for Sender AND Receiver */}
                            {(transferStatus === 'sending' || transferStatus === 'receiving') && (
                                <div className="py-4 text-left">
                                    <div className="flex justify-between items-end mb-4">
                                        <div>
                                            <span className="text-xs font-bold uppercase tracking-wider text-teal-500 mb-1 block">
                                                {transferStatus === 'sending' ? 'Sending File' : 'Receiving File'}
                                            </span>
                                            <h3 className="text-lg font-medium text-white truncate max-w-[200px]" title={pendingFile?.name || 'File'}>
                                                {pendingFile?.name || 'In Progress...'}
                                            </h3>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-sm font-medium text-white block">{Math.round(progress)}%</span>
                                            <span className="text-xs text-neutral-400">{formatBytes(transferSpeed)}/s</span>
                                        </div>
                                    </div>

                                    <div className="w-full h-3 bg-neutral-800 rounded-full overflow-hidden mb-6 relative border border-neutral-700/50">
                                        <div
                                            className="h-full bg-gradient-to-r from-teal-500 to-blue-500 rounded-full transition-all duration-300 relative"
                                            style={{ width: `${progress}%` }}
                                        >
                                            {/* Shine effect */}
                                            <div className="absolute top-0 left-0 w-full h-full bg-white/20" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)', backgroundSize: '200% 100%', animation: 'shimmer 2s infinite' }}></div>
                                        </div>
                                    </div>

                                    <div className="text-center">
                                        <p className="text-sm text-neutral-400 animate-pulse">Please do not close this window...</p>
                                    </div>
                                </div>
                            )}

                            {transferStatus === 'completed' && (
                                <div className="py-8">
                                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                                    <h3 className="text-xl font-medium text-white">Transfer Complete!</h3>
                                    <p className="text-sm text-neutral-400 mt-2">The file was successfully delivered directly P2P.</p>
                                </div>
                            )}

                            {transferStatus === 'rejected' && (
                                <div className="py-8">
                                    <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                                    <h3 className="text-xl font-medium text-white">Transfer Declined</h3>
                                    <p className="text-sm text-neutral-400 mt-2">{selectedUser.username} declined your transfer request.</p>
                                </div>
                            )}

                            {transferStatus === 'failed' && (
                                <div className="py-8">
                                    <XCircle className="w-16 h-16 text-orange-500 mx-auto mb-4" />
                                    <h3 className="text-xl font-medium text-white">Connection Failed</h3>
                                    <p className="text-sm text-neutral-400 mt-2">Failed to establish direct P2P connection.</p>
                                </div>
                            )}

                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-neutral-500 p-8 text-center relative z-10">
                        <div className="w-24 h-24 mb-6 rounded-3xl bg-neutral-900 border border-neutral-800 flex items-center justify-center transform rotate-12 shadow-xl">
                            <Layers className="w-10 h-10 text-neutral-700" />
                        </div>
                        <h2 className="text-2xl font-bold text-neutral-300 mb-2">Select a user to begin</h2>
                        <p className="max-w-sm">Search for someone or select someone from your online list to initiate a secure, serverless file transfer.</p>
                    </div>
                )}
            </div>

            {/* Incoming Request Modal */}
            {incomingRequest && !transferStatus && (
                <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="max-w-md w-full bg-neutral-900 border border-teal-500/30 rounded-3xl shadow-2xl p-8 relative overflow-hidden animate-slide-up">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-500 to-blue-500"></div>

                        <div className="flex items-start mb-6">
                            <div className="p-3 bg-teal-500/10 rounded-2xl mr-4 border border-teal-500/20">
                                <File className="w-8 h-8 text-teal-400" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white mb-1">Incoming Transfer</h3>
                                <p className="text-neutral-400 text-sm"><span className="text-white font-medium">{incomingRequest.senderName}</span> wants to send you a file.</p>
                            </div>
                        </div>

                        <div className="bg-neutral-800/50 rounded-xl p-4 mb-8 border border-neutral-700/50">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm text-neutral-500">File Name</span>
                                <span className="text-sm font-medium text-white truncate max-w-[200px]" title={incomingRequest.fileInfo.name}>{incomingRequest.fileInfo.name}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-neutral-500">Size</span>
                                <span className="text-sm font-medium text-white">{formatBytes(incomingRequest.fileInfo.size)}</span>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={rejectRequest}
                                className="flex-1 py-3 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-medium transition-colors border border-neutral-700"
                            >
                                Decline
                            </button>
                            <button
                                onClick={acceptRequest}
                                className="flex-1 py-3 px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-neutral-950 font-bold transition-colors shadow-lg shadow-teal-500/20"
                            >
                                Accept File
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style jsx global>{`
        @keyframes shimmer {
          100% { transform: translateX(100%); }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out forwards;
        }
        .animate-fade-in {
          animation: slide-up 0.4s ease-out forwards;
        }
      `}</style>
        </div>
    );
}

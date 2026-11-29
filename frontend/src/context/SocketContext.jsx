import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const { token, user } = useContext(AuthContext);

    const SOCKET_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';

    useEffect(() => {
        if (token && user) {
            const newSocket = io(SOCKET_URL, {
                auth: { token },
                transports: ['websocket', 'polling'] // Try WebSocket first
            });

            setSocket(newSocket);

            newSocket.on('connect', () => {
                console.log('✅ Connected to signaling server');
                // Fetch online users on connect
                fetch(`${SOCKET_URL}/api/users/online`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                    .then(res => res.json())
                    .then(data => setOnlineUsers(data))
                    .catch(err => console.error('Failed to fetch online users:', err));
            });

            newSocket.on('user-status-changed', ({ userId, isOnline, peerId }) => {
                setOnlineUsers(prev => {
                    const exists = prev.find(u => u.id === userId);
                    if (exists) {
                        if (!isOnline) {
                            // Remove offline users from list
                            return prev.filter(u => u.id !== userId);
                        }
                        return prev.map(u => u.id === userId ? { ...u, isOnline, peerId } : u);
                    }
                    // If a new user comes online, re-fetch the full list
                    if (isOnline) {
                        fetch(`${SOCKET_URL}/api/users/online`, {
                            headers: { Authorization: `Bearer ${token}` }
                        })
                            .then(res => res.json())
                            .then(data => setOnlineUsers(data))
                            .catch(err => console.error('Failed to refresh online users:', err));
                    }
                    return prev;
                });
            });

            return () => {
                newSocket.close();
            };
        } else {
            if (socket) {
                socket.close();
                setSocket(null);
            }
        }
    }, [token, user]);

    return (
        <SocketContext.Provider value={{ socket, onlineUsers, setOnlineUsers }}>
            {children}
        </SocketContext.Provider>
    );
};

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const SocketContext = createContext();

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
};

const getNotificationIcon = (type) => {
    const icons = {
        appointment: '📅',
        document: '📄',
        chat: '💬',
        system: '🔔',
        success: '✅',
        warning: '⚠️',
        error: '❌'
    };
    return icons[type] || '🔔';
};

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const { user } = useAuth();

    const handleNotification = useCallback((data) => {
        console.log('📬 New notification:', data);

        setNotifications(prev => [{
            id: Date.now(),
            ...data,
            timestamp: new Date()
        }, ...prev]);

        toast.success(data.message, {
            duration: 4000,
            icon: getNotificationIcon(data.type)
        });
    }, []);

    const handleAppointmentUpdate = useCallback((data) => {
        console.log('📅 Appointment update:', data);
        toast.info(`Appointment ${data.status}: ${data.message}`, {
            duration: 5000
        });
    }, []);

    const handleDocumentAnalysisComplete = useCallback((data) => {
        console.log('📄 Document analysis complete:', data);
        toast.success('Document analysis is ready!', {
            duration: 4000,
            icon: '📄'
        });
    }, []);

    useEffect(() => {
        const socketInstance = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
            autoConnect: true,
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionAttempts: 5
        });

        socketInstance.on('connect', () => {
            console.log('✅ Socket.IO connected:', socketInstance.id);
            setIsConnected(true);

            if (user?._id) {
                socketInstance.emit('join', user._id);
            }
        });

        socketInstance.on('disconnect', () => {
            console.log('❌ Socket.IO disconnected');
            setIsConnected(false);
        });

        socketInstance.on('connect_error', (error) => {
            console.error('Socket connection error:', error);
            setIsConnected(false);
        });

        socketInstance.on('notification', handleNotification);
        socketInstance.on('appointmentUpdate', handleAppointmentUpdate);
        socketInstance.on('documentAnalysisComplete', handleDocumentAnalysisComplete);

        setSocket(socketInstance);

        return () => {
            socketInstance.disconnect();
        };
    }, [user, handleNotification, handleAppointmentUpdate, handleDocumentAnalysisComplete]);

    const emitEvent = useCallback((eventName, data) => {
        if (socket && isConnected) {
            socket.emit(eventName, data);
        } else {
            console.warn('Socket not connected. Cannot emit event:', eventName);
        }
    }, [socket, isConnected]);

    const joinRoom = useCallback((roomId) => {
        if (socket && isConnected) {
            socket.emit('joinRoom', roomId);
            console.log(`Joined room: ${roomId}`);
        }
    }, [socket, isConnected]);

    const leaveRoom = useCallback((roomId) => {
        if (socket && isConnected) {
            socket.emit('leaveRoom', roomId);
            console.log(`Left room: ${roomId}`);
        }
    }, [socket, isConnected]);

    const sendChatMessage = useCallback((roomId, message) => {
        if (socket && isConnected) {
            socket.emit('chatMessage', {
                roomId,
                message,
                userId: user?._id,
                userName: user?.name,
                timestamp: new Date()
            });
        }
    }, [socket, isConnected, user]);

    const clearNotifications = useCallback(() => {
        setNotifications([]);
    }, []);

    const markAsRead = useCallback((notificationId) => {
        setNotifications(prev =>
            prev.map(notif =>
                notif.id === notificationId
                    ? { ...notif, read: true }
                    : notif
            )
        );
    }, []);

    const value = {
        socket,
        isConnected,
        notifications,
        emitEvent,
        joinRoom,
        leaveRoom,
        sendChatMessage,
        clearNotifications,
        markAsRead
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};

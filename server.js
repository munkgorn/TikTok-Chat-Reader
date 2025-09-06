require('dotenv').config();

const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { TikTokConnectionWrapper, getGlobalConnectionCount } = require('./connectionWrapper');
const { clientBlocked } = require('./limiter');

const app = express();
const httpServer = createServer(app);

// Enable cross origin resource sharing
const io = new Server(httpServer, {
    cors: {
        origin: '*'
    }
});


io.on('connection', (socket) => {
    let tiktokConnectionWrapper;

    console.info('New connection from origin', socket.handshake.headers['origin'] || socket.handshake.headers['referer']);

    socket.on('setUniqueId', (uniqueId, options) => {

        // Prohibit the client from specifying these options (for security reasons)
        if (typeof options === 'object' && options) {
            delete options.requestOptions;
            delete options.websocketOptions;
        } else {
            options = {};
        }

        // Session ID in .env file is recommended for reliable connections
        if (process.env.SESSIONID && process.env.SESSIONID.trim()) {
            options.sessionId = process.env.SESSIONID.trim();
            console.info(`Using SessionId for authentication (length: ${options.sessionId.length})`);
        } else {
            console.warn('⚠️  No SESSIONID found in .env file. Connections may fail due to TikTok authentication requirements.');
            console.warn('   To fix this: Add your TikTok sessionId to the .env file. See README for instructions.');
        }

        // Apply additional configuration from .env
        if (process.env.REQUEST_POLLING_INTERVAL_MS) {
            options.requestPollingIntervalMs = parseInt(process.env.REQUEST_POLLING_INTERVAL_MS);
        }
        
        if (process.env.CONNECTION_TIMEOUT_MS) {
            options.connectionTimeout = parseInt(process.env.CONNECTION_TIMEOUT_MS);
        }

        // Check if rate limit exceeded
        if (process.env.ENABLE_RATE_LIMIT && clientBlocked(io, socket)) {
            socket.emit('tiktokDisconnected', 'You have opened too many connections or made too many connection requests. Please reduce the number of connections/requests or host your own server instance. The connections are limited to avoid that the server IP gets blocked by TokTok.');
            return;
        }

        // Validate uniqueId before attempting connection
        if (!uniqueId || typeof uniqueId !== 'string' || uniqueId.trim().length === 0) {
            socket.emit('tiktokDisconnected', 'Invalid TikTok username provided. Please enter a valid username.');
            return;
        }

        // Clean the uniqueId (remove @ symbol if present and whitespace)
        const cleanUniqueId = uniqueId.replace('@', '').trim();
        
        // Connect to the given username (uniqueId)
        try {
            tiktokConnectionWrapper = new TikTokConnectionWrapper(cleanUniqueId, options, true);
            
            // Add a small delay before connecting to prevent rapid connection attempts
            setTimeout(() => {
                if (tiktokConnectionWrapper && !tiktokConnectionWrapper.clientDisconnected) {
                    tiktokConnectionWrapper.connect();
                }
            }, 100);
            
        } catch (err) {
            console.error(`Failed to create TikTok connection wrapper for ${cleanUniqueId}:`, err);
            socket.emit('tiktokDisconnected', `Connection setup failed: ${err.message || err.toString()}`);
            return;
        }

        // Redirect wrapper control events once
        tiktokConnectionWrapper.once('connected', state => socket.emit('tiktokConnected', state));
        tiktokConnectionWrapper.once('disconnected', reason => socket.emit('tiktokDisconnected', reason));
        
        // Handle errors from the connection wrapper
        tiktokConnectionWrapper.on('error', (errorData) => {
            console.error(`TikTok Error for ${uniqueId}:`, errorData);
            socket.emit('tiktokError', {
                message: errorData.info || 'Connection error occurred',
                details: errorData.exception || 'Unknown error'
            });
        });

        // Notify client when stream ends
        tiktokConnectionWrapper.connection.on('streamEnd', () => socket.emit('streamEnd'));

        // Redirect message events
        tiktokConnectionWrapper.connection.on('roomUser', msg => socket.emit('roomUser', msg));
        tiktokConnectionWrapper.connection.on('member', msg => socket.emit('member', msg));
        tiktokConnectionWrapper.connection.on('chat', msg => socket.emit('chat', msg));
        tiktokConnectionWrapper.connection.on('gift', msg => socket.emit('gift', msg));
        tiktokConnectionWrapper.connection.on('social', msg => socket.emit('social', msg));
        tiktokConnectionWrapper.connection.on('like', msg => socket.emit('like', msg));
        tiktokConnectionWrapper.connection.on('questionNew', msg => socket.emit('questionNew', msg));
        tiktokConnectionWrapper.connection.on('linkMicBattle', msg => socket.emit('linkMicBattle', msg));
        tiktokConnectionWrapper.connection.on('linkMicArmies', msg => socket.emit('linkMicArmies', msg));
        tiktokConnectionWrapper.connection.on('liveIntro', msg => socket.emit('liveIntro', msg));
        tiktokConnectionWrapper.connection.on('emote', msg => socket.emit('emote', msg));
        tiktokConnectionWrapper.connection.on('envelope', msg => socket.emit('envelope', msg));
        tiktokConnectionWrapper.connection.on('subscribe', msg => socket.emit('subscribe', msg));
    });

    socket.on('disconnect', () => {
        if (tiktokConnectionWrapper) {
            tiktokConnectionWrapper.disconnect();
        }
    });
});

// Emit global connection statistics
setInterval(() => {
    io.emit('statistic', { globalConnectionCount: getGlobalConnectionCount() });
}, 5000)

// Serve frontend files
app.use(express.static('public'));

// Start http listener
const port = process.env.PORT || 8081;
httpServer.listen(port);
console.info(`Server running! Please visit http://localhost:${port}`);
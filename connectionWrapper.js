const { WebcastPushConnection } = require('tiktok-live-connector');
const { EventEmitter } = require('events');

let globalConnectionCount = 0;

/**
 * TikTok LIVE connection wrapper with advanced reconnect functionality and error handling
 */
class TikTokConnectionWrapper extends EventEmitter {
    constructor(uniqueId, options, enableLog) {
        super();

        this.uniqueId = uniqueId;
        this.enableLog = enableLog;

        // Connection State
        this.clientDisconnected = false;
        this.reconnectEnabled = true;
        this.reconnectCount = 0;
        this.reconnectWaitMs = 1000;
        this.maxReconnectAttempts = 5;
        this.isConnecting = false;

        // Add defensive options to prevent undefined status errors and support new API requirements
        const safeOptions = {
            fetchRoomInfoOnConnect: false, // Disable to avoid undefined roomInfo.status errors
            enableExtendedGiftInfo: false, // Keep disabled for better performance
            processInitialData: true, // Keep enabled for chat history
            enableWebsocketUpgrade: true, // Try websocket first, fallback to polling if needed
            requestPollingIntervalMs: 1000, // Default polling interval for when websocket fails
            // New options for enhanced connectivity and authentication
            sessionId: null, // Will be set from options if provided
            enableRequestPolling: true, // Enable polling fallback
            requestOptions: {
                timeout: 10000, // 10 second timeout for requests
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            },
            ...options // Allow user options to override defaults
        };

        // Log sessionId usage for debugging
        if (safeOptions.sessionId) {
            this.log(`Using sessionId authentication (sessionId length: ${safeOptions.sessionId.length})`);
        } else {
            this.log(`Connecting without sessionId - may fallback to request polling if websocket fails`);
        }

        this.connection = new WebcastPushConnection(uniqueId, safeOptions);

        this.connection.on('streamEnd', () => {
            this.log(`streamEnd event received, giving up connection`);
            this.reconnectEnabled = false;
        })

        this.connection.on('disconnected', () => {
            globalConnectionCount -= 1;
            this.log(`TikTok connection disconnected`);
            this.scheduleReconnect();
        });

        this.connection.on('error', (err) => {
            const errorInfo = err.info || 'Unknown error';
            const errorException = err.exception || err.message || err.toString();
            
            this.log(`Error event triggered: ${errorInfo}, ${errorException}`);
            console.error('TikTok Connection Error Details:', {
                info: errorInfo,
                exception: errorException,
                fullError: err
            });
            
            // Emit error to parent for handling
            this.emit('error', {
                info: errorInfo,
                exception: errorException,
                originalError: err
            });
        })
    }

    connect(isReconnect) {
        // Prevent multiple concurrent connection attempts
        if (this.isConnecting) {
            this.log('Connection already in progress, skipping duplicate attempt');
            return;
        }

        this.isConnecting = true;
        
        // Add connection timeout
        const connectionTimeout = setTimeout(() => {
            this.isConnecting = false;
            const timeoutError = new Error('Connection timeout after 30 seconds');
            this.log(`Connection timeout for ${isReconnect ? 'reconnect' : 'initial connection'}`);
            
            if (isReconnect) {
                this.scheduleReconnect(timeoutError);
            } else {
                this.emit('disconnected', this.formatErrorForClient(timeoutError));
            }
        }, 30000);

        this.connection.connect().then((state) => {
            clearTimeout(connectionTimeout);
            this.isConnecting = false;
            this.log(`${isReconnect ? 'Reconnected' : 'Connected'} to roomId ${state.roomId}, websocket: ${state.upgradedToWebsocket}`);

            globalConnectionCount += 1;

            // Reset reconnect vars
            this.reconnectCount = 0;
            this.reconnectWaitMs = 1000;

            // Client disconnected while establishing connection => drop connection
            if (this.clientDisconnected) {
                this.connection.disconnect();
                return;
            }

            // Notify client
            if (!isReconnect) {
                this.emit('connected', state);
            }

        }).catch((err) => {
            clearTimeout(connectionTimeout);
            this.isConnecting = false;
            
            // Enhanced error logging with more details
            const errorMsg = err.message || err.toString();
            this.log(`${isReconnect ? 'Reconnect' : 'Connection'} failed: ${errorMsg}`);
            
            // Log additional error details for debugging
            console.error(`TikTok Connection Failed (@${this.uniqueId}):`, {
                message: errorMsg,
                stack: err.stack,
                isReconnect: isReconnect,
                reconnectCount: this.reconnectCount
            });

            if (isReconnect) {
                // Schedule the next reconnect attempt
                this.scheduleReconnect(err);
            } else {
                // Notify client with more specific error message
                const clientError = this.formatErrorForClient(err);
                this.emit('disconnected', clientError);
            }
        })
    }

    scheduleReconnect(reason) {

        if (!this.reconnectEnabled) {
            return;
        }

        if (this.reconnectCount >= this.maxReconnectAttempts) {
            this.log(`Give up connection, max reconnect attempts exceeded`);
            this.emit('disconnected', `Connection lost. ${reason}`);
            return;
        }

        this.log(`Try reconnect in ${this.reconnectWaitMs}ms`);

        setTimeout(() => {
            if (!this.reconnectEnabled || this.reconnectCount >= this.maxReconnectAttempts) {
                return;
            }

            this.reconnectCount += 1;
            this.reconnectWaitMs *= 2;
            this.connect(true);

        }, this.reconnectWaitMs)
    }

    disconnect() {
        this.log(`Client connection disconnected`);

        this.clientDisconnected = true;
        this.reconnectEnabled = false;

        if (this.connection.getState().isConnected) {
            this.connection.disconnect();
        }
    }

    log(logString) {
        if (this.enableLog) {
            console.log(`WRAPPER @${this.uniqueId}: ${logString}`);
        }
    }

    /**
     * Format error messages for client consumption
     * @param {Error} err - The error object
     * @returns {string} - Formatted error message
     */
    formatErrorForClient(err) {
        const errorMsg = err.message || err.toString();
        
        // Handle new authentication and API errors
        if (errorMsg.includes('websocket upgrade') && errorMsg.includes('sessionId')) {
            return `TikTok connection failed: Authentication required. TikTok now requires a sessionId for connections. Please add your TikTok sessionId to the .env file. See README for instructions on how to obtain it.`;
        }
        
        if (errorMsg.includes('illegal secret key') || errorMsg.includes('handshake-status: 417')) {
            return `TikTok connection failed: Authentication rejected. The sessionId may be invalid or expired. Please obtain a fresh sessionId from your TikTok account.`;
        }
        
        if (errorMsg.includes('Failed to extract the LiveRoom object from SIGI_STATE')) {
            return `TikTok connection failed: Unable to parse TikTok page data. This may require authentication with a valid sessionId.`;
        }
        
        if (errorMsg.includes('API Error 19881007') || errorMsg.includes('user_not_found')) {
            return `Cannot connect to TikTok user "${this.uniqueId}": User not found or authentication required. The user may be offline, the username may be incorrect, or you may need to provide a sessionId for authentication.`;
        }
        
        if (errorMsg.includes('FetchIsLiveError') || errorMsg.includes('Failed to retrieve Room ID from all sources')) {
            return `TikTok connection failed: Could not determine if user is live. This usually means authentication is required. Please add your TikTok sessionId to the .env file or verify the user is currently streaming.`;
        }
        
        if (errorMsg.includes('You lack authorization for this endpoint') || errorMsg.includes('eulerstream.com')) {
            return `TikTok connection failed: All fallback authentication methods require premium access. Please provide your own TikTok sessionId in the .env file.`;
        }
        
        // Handle specific TikTok connection errors (legacy support)
        if (errorMsg.includes('Cannot read properties of undefined')) {
            return `TikTok connection failed: Stream may be offline or username incorrect. Please verify the username and try again.`;
        }
        
        if (errorMsg.includes('LIVE has ended')) {
            return `The TikTok LIVE stream has ended.`;
        }
        
        if (errorMsg.includes('Failed to retrieve room_id')) {
            return `Cannot connect to TikTok user "${this.uniqueId}". Please check if the username is correct and the user is currently live.`;
        }
        
        if (errorMsg.includes('User might be offline')) {
            return `TikTok user "${this.uniqueId}" appears to be offline or not streaming.`;
        }
        
        if (errorMsg.includes('rate limit') || errorMsg.includes('Rate limit')) {
            return `Connection rate limited by TikTok. Please wait a moment and try again.`;
        }
        
        if (errorMsg.includes('Network') || errorMsg.includes('timeout')) {
            return `Network connection failed. Please check your internet connection and try again.`;
        }
        
        if (errorMsg.includes('Connection timeout')) {
            return `TikTok connection timed out. The server may be busy or the user may not be live. Please try again.`;
        }
        
        // Default error message with sessionId hint
        return `TikTok connection failed: ${errorMsg}. If this persists, try adding your TikTok sessionId to the .env file for authentication.`;
    }
}

module.exports = {
    TikTokConnectionWrapper,
    getGlobalConnectionCount: () => {
        return globalConnectionCount;
    }
};
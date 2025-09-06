/**
 * Test script to verify TikTok connection fixes
 * Usage: node test-connection.js [username]
 */

const { TikTokConnectionWrapper } = require('./connectionWrapper');

function testConnection(username) {
    console.log(`\n=== Testing TikTok Connection for @${username} ===`);
    
    const options = {
        // Test with our safe defaults
    };
    
    const wrapper = new TikTokConnectionWrapper(username, options, true);
    
    // Test event handlers
    wrapper.on('connected', (state) => {
        console.log('✅ Connection successful!');
        console.log(`Room ID: ${state.roomId}`);
        console.log(`WebSocket upgraded: ${state.upgradedToWebsocket}`);
        
        // Disconnect after 5 seconds
        setTimeout(() => {
            console.log('🔌 Disconnecting...');
            wrapper.disconnect();
        }, 5000);
    });
    
    wrapper.on('disconnected', (reason) => {
        console.log('❌ Disconnected:', reason);
        process.exit(1);
    });
    
    wrapper.on('error', (error) => {
        console.log('🚨 Error event:', error);
    });
    
    // Add connection events from the internal connection
    wrapper.connection.on('chat', (msg) => {
        console.log(`💬 ${msg.uniqueId}: ${msg.comment}`);
    });
    
    wrapper.connection.on('member', (msg) => {
        console.log(`👋 ${msg.uniqueId} joined`);
    });
    
    wrapper.connection.on('gift', (msg) => {
        console.log(`🎁 ${msg.uniqueId} sent ${msg.giftName} x${msg.repeatCount}`);
    });
    
    wrapper.connection.on('like', (msg) => {
        console.log(`❤️ ${msg.uniqueId} liked (${msg.likeCount} likes)`);
    });
    
    // Start connection
    try {
        wrapper.connect();
    } catch (err) {
        console.error('❌ Failed to start connection:', err.message);
        process.exit(1);
    }
}

// Test with command line argument or default
const username = process.argv[2] || 'officialgeilegisela';
testConnection(username);

// Handle process exit
process.on('SIGINT', () => {
    console.log('\n👋 Exiting...');
    process.exit(0);
});
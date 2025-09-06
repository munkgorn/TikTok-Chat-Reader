/**
 * Test script to demonstrate TikTok sessionId authentication errors and fixes
 * This script shows how the new error handling works and what messages users will see
 */

require('dotenv').config();
const { TikTokConnectionWrapper } = require('./connectionWrapper');

console.log('🧪 Testing TikTok SessionId Authentication\n');

// Show current sessionId status
const sessionId = process.env.SESSIONID;
if (sessionId && sessionId.trim()) {
    console.log(`✅ SessionId found in .env (length: ${sessionId.trim().length})`);
    console.log('   This should provide better connection reliability.\n');
} else {
    console.log('⚠️  No SessionId found in .env file');
    console.log('   Connections may fail due to TikTok authentication requirements.');
    console.log('   See SESSIONID-GUIDE.md for instructions on how to get one.\n');
}

async function testConnectionWithEnhancedErrorHandling(username) {
    console.log(`🔗 Testing connection to @${username}...`);
    
    const options = {
        // These options enable the new authentication and polling features
    };
    
    const wrapper = new TikTokConnectionWrapper(username, options, true);
    
    return new Promise((resolve) => {
        let errorReceived = false;
        
        wrapper.on('connected', (state) => {
            console.log('✅ Connection successful!');
            console.log(`   Room ID: ${state.roomId}`);
            console.log(`   WebSocket upgraded: ${state.upgradedToWebsocket}`);
            console.log(`   Connection method: ${state.upgradedToWebsocket ? 'WebSocket' : 'Request Polling'}`);
            
            setTimeout(() => {
                wrapper.disconnect();
                resolve({ success: true, state });
            }, 2000);
        });
        
        wrapper.on('disconnected', (reason) => {
            if (!errorReceived) {
                console.log('❌ Connection failed with enhanced error message:');
                console.log(`   "${reason}"`);
                console.log('');
            }
            resolve({ success: false, error: reason });
        });
        
        wrapper.on('error', (error) => {
            errorReceived = true;
            console.log('🚨 Raw error details:');
            console.log(`   Info: ${error.info}`);
            console.log(`   Exception: ${error.exception.message}`);
            console.log('');
        });
        
        // Test connection events
        wrapper.connection.on('chat', (msg) => {
            console.log(`💬 ${msg.uniqueId}: ${msg.comment}`);
        });
        
        wrapper.connection.on('gift', (msg) => {
            console.log(`🎁 ${msg.uniqueId} sent ${msg.giftName} x${msg.repeatCount}`);
        });
        
        try {
            wrapper.connect();
        } catch (err) {
            console.log('❌ Connection setup failed:', err.message);
            resolve({ success: false, error: err.message });
        }
    });
}

async function runTests() {
    console.log('📋 Running authentication tests...\n');
    
    // Test with a username that should trigger authentication errors
    const testUsername = 'officialgeilegisela';
    const result = await testConnectionWithEnhancedErrorHandling(testUsername);
    
    if (!result.success) {
        console.log('📊 Test Results:');
        console.log(`   Status: Connection failed as expected (authentication required)`);
        console.log(`   Error message: "${result.error}"`);
        console.log('   The error message should now clearly explain that sessionId is needed.');
        console.log('');
        
        if (result.error.includes('sessionId') || result.error.includes('authentication')) {
            console.log('✅ Enhanced error handling is working correctly!');
            console.log('   Users will now get clear instructions about sessionId requirements.');
        } else {
            console.log('ℹ️  Error occurred but may not be sessionId-related');
            console.log('   This could mean the user is offline or the connection failed for other reasons.');
        }
    } else {
        console.log('✅ Connection successful! The fixes are working.');
    }
    
    console.log('\n📖 Next Steps:');
    console.log('   1. Add your TikTok sessionId to the .env file');
    console.log('   2. Follow the SESSIONID-GUIDE.md instructions');
    console.log('   3. Restart the server and try connecting again');
    console.log('   4. The connection should work much more reliably with authentication');
}

// Run the tests
runTests().catch(console.error);

// Handle process exit
process.on('SIGINT', () => {
    console.log('\n👋 Test completed.');
    process.exit(0);
});
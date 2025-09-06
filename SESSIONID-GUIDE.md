# TikTok SessionId Authentication Guide

## Why is SessionId Required?

TikTok has tightened their API security and now requires authentication for accessing live stream data. Without a valid sessionId, you may encounter these errors:

- `TikTok does not offer a websocket upgrade. Please provide a valid sessionId to use request polling instead`
- `handshake-msg: illegal secret key`
- `handshake-status: 417`
- `Failed to retrieve Room ID from all sources`

## How to Get Your TikTok SessionId

### Method 1: Browser Developer Tools (Recommended)

1. **Open TikTok.com** in your web browser
2. **Log into your TikTok account** if you haven't already
3. **Open Developer Tools** by pressing `F12` (or `Ctrl+Shift+I` on Windows/Linux, `Cmd+Opt+I` on Mac)
4. **Go to the Application tab** (or Storage tab in Firefox)
5. **Expand the Cookies section** on the left sidebar
6. **Click on `https://www.tiktok.com`**
7. **Find the cookie named `sessionid`**
8. **Copy the entire value** (it will be a long string of letters and numbers)

### Method 2: Network Tab Method

1. **Open TikTok.com** and log in
2. **Open Developer Tools** (`F12`)
3. **Go to the Network tab**
4. **Refresh the page** (`F5`)
5. **Look for any request** to TikTok
6. **Click on the request** and go to the Headers section
7. **Find the Cookie header** and look for `sessionid=...`
8. **Copy the value** after `sessionid=`

## How to Use the SessionId

### Step 1: Add to .env File

1. **Open the `.env` file** in your project directory
2. **Find the line** that says `SESSIONID=`
3. **Paste your sessionId value** after the equals sign:
   ```
   SESSIONID=your_long_session_id_here
   ```
4. **Save the file**

### Step 2: Restart the Server

After adding your sessionId, restart the TikTok Chat Reader server:

```bash
node server.js
```

You should see a confirmation message:
```
Using SessionId for authentication (length: XX)
```

## Important Notes

### Security Warnings
- **Keep your sessionId private** - it's like a password to your TikTok account
- **Don't share your sessionId** with others
- **Don't commit the .env file** to version control with your real sessionId

### SessionId Expiration
- SessionIds can **expire** after some time (usually days or weeks)
- If connections start failing again, you may need to **get a fresh sessionId**
- **Signs of expired sessionId:**
  - `Authentication rejected` errors
  - `illegal secret key` errors
  - Connections that worked before suddenly fail

### Usage Limitations
- Using sessionId allows **read-only access** to live streams (comments, gifts, etc.)
- **Don't spam or abuse** TikTok's services - this could lead to account suspension
- **Respect TikTok's terms of service**

## Troubleshooting

### SessionId Not Working?
1. **Check the sessionId is complete** - it should be a long string (50+ characters)
2. **Make sure there are no extra spaces** before or after the sessionId
3. **Try getting a fresh sessionId** - the old one might have expired
4. **Clear your browser cache** and log in again to get a new sessionId

### Still Getting Connection Errors?
1. **Verify the TikTok user is actually live streaming**
2. **Check your internet connection**
3. **Try a different TikTok username**
4. **Look at the server console** for more detailed error messages

### Alternative: Running Without SessionId
While not recommended, you can try connecting without sessionId, but success rates will be much lower. The application will attempt to use fallback methods, but these are unreliable and may require premium services.

## Example .env Configuration

```env
# TikTok Session ID (Required for authentication)
SESSIONID=7a8b9c0d1e2f3g4h5i6j7k8l9m0n1o2p3q4r5s6t7u8v9w0x1y2z3

# Server Configuration  
PORT=8081

# Rate Limiting (Optional)
ENABLE_RATE_LIMIT=false

# Advanced Options (Optional)
REQUEST_POLLING_INTERVAL_MS=1000
CONNECTION_TIMEOUT_MS=30000
MAX_RECONNECT_ATTEMPTS=5
```

## Legal and Ethical Considerations

- **Only use this for personal/educational purposes**
- **Respect TikTok's terms of service**
- **Don't use sessionId for automated messaging** or spamming
- **Consider the privacy** of TikTok users whose streams you're monitoring
- **This tool is for legitimate use cases** like content moderation, analytics, or personal stream monitoring

## Need Help?

If you're still having trouble:
1. Check the console output for specific error messages
2. Verify your sessionId is correct and recent
3. Make sure the TikTok user is currently live streaming
4. Try with a different TikTok username to test connectivity
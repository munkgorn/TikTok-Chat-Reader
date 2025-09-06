# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Running the Application
- `npm i` - Install all required dependencies
- `node server.js` - Start the application server (default port 8081)
- Server will be available at `http://localhost:8081`

### Environment Configuration
- Create `.env` file for optional configurations:
  - `SESSIONID` - TikTok session ID for enhanced API access
  - `ENABLE_RATE_LIMIT` - Enable connection rate limiting
  - `PORT` - Server port (default: 8081)

## Architecture Overview

### Core Components
- **server.js** - Main Express server with Socket.IO integration. Handles WebSocket connections and serves static files from `public/` directory
- **connectionWrapper.js** - TikTok connection wrapper with automatic reconnection logic and error handling. Manages `tiktok-live-connector` instances
- **limiter.js** - Rate limiting system that tracks IP-based connection counts and request rates to prevent abuse
- **public/** - Frontend files served statically by Express

### Key Dependencies
- **tiktok-live-connector** (^1.1.5) - Core library for connecting to TikTok LIVE streams
- **socket.io** (^4.4.1) - Real-time bidirectional communication between server and clients
- **express** (^4.17.2) - Web server framework
- **dotenv** (^16.0.0) - Environment variable management

### Data Flow
1. Client connects via Socket.IO and provides a TikTok `uniqueId` (username)
2. Server creates `TikTokConnectionWrapper` instance with reconnection capabilities
3. Wrapper establishes connection to TikTok LIVE API using `tiktok-live-connector`
4. Real-time events (chat, gifts, likes, etc.) are forwarded from TikTok API ’ wrapper ’ Socket.IO ’ client
5. Rate limiting prevents excessive connections from same IP

### Event Types Forwarded
- `chat` - Chat messages from viewers
- `gift` - Virtual gifts sent to streamer
- `like` - Like interactions
- `member` - New viewers joining
- `social` - Social interactions (shares, follows)
- `streamEnd` - When live stream ends
- `roomUser`, `questionNew`, `linkMicBattle`, `linkMicArmies`, `liveIntro`, `emote`, `envelope`, `subscribe` - Additional stream events

### Rate Limiting
- Maximum 10 connections per IP
- Maximum 5 requests per minute per IP
- Configurable via `maxIpConnections` and `maxIpRequestsPerMinute` in limiter.js

### Reconnection Logic
- Automatic reconnection with exponential backoff (starting at 1s, doubling each attempt)
- Maximum 5 reconnection attempts before giving up
- Reconnections disabled when stream ends or client disconnects
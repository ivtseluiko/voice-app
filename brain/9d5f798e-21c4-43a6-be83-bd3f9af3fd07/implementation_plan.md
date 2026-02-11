# Implementation Plan - Voice Calling App

## Goal
Deploy the voice calling application to a public server so it can be used over the internet.

## User Review Required
> [!IMPORTANT]
> **HTTPS is MANDATORY** for WebRTC over the internet.
> `getUserMedia` (microphone access) **will fail** if the site is served over HTTP (except for localhost).

## Deployment Options

### Option 1: Cloud Hosting (Recommended)
Use a platform that handles Node.js and SSL (HTTPS) automatically.
- **Render / Railway / Glitch**:
  - **Pros**: Automatic HTTPS, easy git-push deployment.
  - **Cons**: Free tiers might sleep (Glitch/Render) causing initial lag.

### Option 2: VPS (DigitalOcean/AWS)
- **Pros**: Full control, static IP.
- **Cons**: Requires setting up Nginx, SSL certificates (Let's Encrypt), and firewall manually.

### Option 3: Tunneling (ngrok)
- **Pros**: Runs on your local machine, exposed to internet instantly with HTTPS. Good for quick testing with friends.
- **Cons**: URL changes every start (unless paid), relies on your computer being on.

## Proposed Changes

### Configuration
#### [MODIFY] package.json
- Ensure `engines` field is set (for some hosts).
- Ensure `start` script is correct (Done).

### Documentation
#### [NEW] deployment.md
- Step-by-step guide for:
  - **Quickest**: Using `ngrok` for instant HTTPS testing.
  - **Permanent**: Deploying to **Render** (free tier, easy HTTPS).

## Verification Plan

### Manual Verification
1.  **Deploy**:
    - Push code to GitHub (or use ngrok locally).
    - Deploy to Render.
2.  **Test**:
    - Open the plain `https://...` URL on two devices (e.g., phone on 4G and laptop on WiFi).
    - Verify microphone permissions work (due to HTTPS).
    - Verify call connects (signaling works).
    - **Verify Audio**: Check if audio flows between networks.
      - *Note*: If audio fails but call connects, we might need a TURN server. For now, we test if standard STUN is enough.

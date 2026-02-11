# Deployment Guide

This guide explains how to make your Voice Calling App accessible over the internet using **HTTPS** (required for microphone access).

## Option 1: Instant Sharing with `ngrok` (Recommended for Quick Testing)

This method temporarily exposes your *local* server to the internet.

1.  **Install `ngrok`**:
    - MacOS (Homebrew): `brew install ngrok/ngrok/ngrok`
    - Or download from [ngrok.com](https://ngrok.com/download).

2.  **Start your Local Server**:
    - Open a terminal in `voice-calling-app`.
    - Run: `npm start` (ensure it's running on port 3001).

3.  **Start `ngrok`**:
    - Open a *new* terminal window.
    - Run: `ngrok http 3001`

4.  **Copy the URL**:
    - `ngrok` will show a Forwarding URL like `https://a1b2-c3d4.ngrok-free.app`.
    - **Share this URL** with your friend.
    - Open it on both devices.

> **Note**: The URL changes every time you restart `ngrok` (on the free plan).

---

## Option 2: Permanent Cloud Hosting (Render)

This method permanently hosts your app for free.

1.  **Push to GitHub**:
    - Create a new repository on GitHub.
    - Push your `voice-calling-app` code to it.

2.  **Deploy on Render**:
    - Go to [dashboard.render.com](https://dashboard.render.com/).
    - Click **New +** -> **Web Service**.
    - Connect your GitHub repository.
    - **Settings**:
        - **Runtime**: `Node`
        - **Build Command**: `npm install`
        - **Start Command**: `npm start`
    - Click **Create Web Service**.

3.  **Access**:
    - Render will give you a URL like `https://voice-app.onrender.com`.
    - Use this URL anytime!

## Troubleshooting

- **Microphone Error**: Ensure you are using the **HTTPS** version of the URL.
- **Connection Failure**: WebRTC connections (P2P) can sometimes be blocked by strict corporate firewalls or symmetric NATs. If calls connect but no audio flows over the internet (while working locally), you may need a TURN server (which costs money/setup). For most home WiFi/4G connections, the default STUN server usually works.

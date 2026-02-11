# Voice Calling App Walkthrough

## Overview
This is a simple voice-only calling application that works over a local network (WiFi) using WebRTC and Socket.io.

## Prerequisites
- Node.js installed.
- Two devices connected to the same WiFi network (or local testing in two browser tabs).

## How to Run

1.  **Start the Server**:
    Open a terminal in the project directory (`voice-calling-app`) and run:
    ```bash
    npm start
    ```
    (Or `node server/index.js`)

2.  **Access the App**:
    - **On the host machine**: Open `http://localhost:3001` in your browser.
    - **On another device**: Find your computer's local IP address (e.g., `192.168.1.5`) and open `http://192.168.1.5:3001`.

3.  **Allow Permissions**:
    - The browser will ask for microphone permission. Click **Allow**.

## How to Use

1.  **Get ID**:
    - On the first device, look for "My ID" (e.g., `abc123xyz`).
    - Copy this ID.

2.  **Connect**:
    - On the second device, paste the first device's ID into the "Partner ID" box.
    - Click **Call**.

3.  **Talk**:
    - The status should change to "Call Accepted".
    - You should be able to hear audio from the other device.

## Troubleshooting
- **No Audio**: Ensure microphone permissions are granted on both devices. Check volume levels.
- **Connection Issues**: Ensure both devices are on the exact same WiFi network. Check if a firewall is blocking port 3001 on the host machine.
- **Mobile Safari**: Might require HTTPS for microphone access. For local valid testing, use Chrome/Firefox on desktop or Android.

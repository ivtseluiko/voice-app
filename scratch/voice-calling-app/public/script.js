const socket = io();

// UI Elements
const overlay = document.getElementById('start-overlay');
const statusMsg = document.getElementById('status-msg');
const muteMsg = document.getElementById('mute-msg');
const visualizerCircle = document.getElementById('visualizer-circle');
const audioContainer = document.getElementById('audio-container');

// State
let localStream;
let audioContext;
let analyser;
let dataArray;
let isMuted = false;
const peers = {}; // socketId -> RTCPeerConnection

const rtcConfig = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// 1. User Interaction (Click to Start)
overlay.addEventListener('click', async () => {
    overlay.classList.add('hidden');
    statusMsg.innerText = "Initializing...";
    await initAudio();
    joinLobby();
});

// Toggle Mute on Circle Click
visualizerCircle.addEventListener('click', () => {
    if (!localStream) return;

    isMuted = !isMuted;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
        audioTrack.enabled = !isMuted;
    }

    if (isMuted) {
        muteMsg.classList.remove('hidden');
    } else {
        muteMsg.classList.add('hidden');
    }
});

// 2. Audio & Visualizer Setup
async function initAudio() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });

        // Setup Audio Context & Visualizer
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        const bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);

        // Connect Local Stream to Analyser
        const localSource = audioContext.createMediaStreamSource(localStream);
        localSource.connect(analyser);

        animateVisualizer();
    } catch (err) {
        console.error("Microphone error:", err);
    }
}

// Colors: Blue -> Light Blue -> Dark Blue -> Light Purple -> Purple -> Dark Purple
const colors = [
    [0, 123, 255],   // Blue
    [100, 200, 255], // Light Blue
    [0, 50, 150],    // Dark Blue
    [200, 150, 255], // Light Purple
    [150, 50, 255],  // Purple
    [80, 0, 150]     // Dark Purple
];

let currentIndex = 0;
let nextIndex = 1;
let interpolationFactor = 0;

function animateVisualizer() {
    if (!analyser) return;

    requestAnimationFrame(animateVisualizer);

    if (isMuted) {
        // Red state when muted
        visualizerCircle.style.transform = `scale(1.0)`;
        visualizerCircle.style.background = `radial-gradient(circle at 30% 30%, rgba(255,200,200,0.4), rgb(200, 0, 0))`;
        visualizerCircle.style.boxShadow = `0 0 20px rgba(255, 0, 0, 0.5)`;
        return;
    }

    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
    }
    const average = sum / dataArray.length;

    // Scale: Smoother, less jumpy
    const targetScale = 1 + (average / 200);
    // We could use linear interpolation for scale too, but direct mapping is reactive enough for voice.

    // Color Transition Logic
    // Move factor based on volume. Louder = faster change? 
    // Or just simple continuous smooth flow? Let's do continuous slow flow + volume boost
    interpolationFactor += 0.005 + (average / 5000);

    if (interpolationFactor >= 1) {
        interpolationFactor = 0;
        currentIndex = nextIndex;
        nextIndex = (nextIndex + 1) % colors.length;
    }

    const c1 = colors[currentIndex];
    const c2 = colors[nextIndex];

    const r = Math.round(c1[0] + (c2[0] - c1[0]) * interpolationFactor);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * interpolationFactor);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * interpolationFactor);

    const color = `rgb(${r}, ${g}, ${b})`;

    visualizerCircle.style.transform = `scale(${targetScale})`;
    // Use background instead of radial-gradient for smoother solid color jelly look, or gradient
    visualizerCircle.style.background = `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4), ${color})`;
    visualizerCircle.style.boxShadow = `0 0 ${20 + average / 2}px ${color}`;
}

// 3. Signaling & Mesh Networking
function joinLobby() {
    socket.emit('join-room');
}

socket.on('user-connected', async (userId) => {
    console.log('User connected:', userId);
    await createPeerConnection(userId, true); // true = initiator
});

socket.on('user-disconnected', (userId) => {
    console.log('User disconnected:', userId);
    if (peers[userId]) {
        peers[userId].close();
        delete peers[userId];
    }
});

socket.on('offer', async (payload) => {
    await createPeerConnection(payload.caller, false, payload.sdp);
});

socket.on('answer', async (payload) => {
    const pc = peers[payload.caller];
    if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    }
});

socket.on('ice-candidate', async (payload) => {
    const pc = peers[payload.caller];
    if (pc) {
        try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch (e) {
            console.error('Error adding ice candidate', e);
        }
    }
});

async function createPeerConnection(targetId, isInitiator, offerSdp = null) {
    if (peers[targetId]) return; // Already exists

    const pc = new RTCPeerConnection(rtcConfig);
    peers[targetId] = pc;

    // Add local stream
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    // Handle remote stream
    pc.ontrack = (event) => {
        // 1. Play the audio (Standard WebRTC)
        const remoteStream = event.streams[0];
        const audioEl = new Audio();
        audioEl.srcObject = remoteStream;
        audioEl.autoplay = true;
        audioContainer.appendChild(audioEl);

        // 2. Connect to Visualizer
        // We need to clone the stream or source to connect it to Web Audio API
        // while also letting it play via the <audio> element or audioContext.destination
        if (audioContext) {
            const remoteSource = audioContext.createMediaStreamSource(remoteStream);
            remoteSource.connect(analyser); // Visualize it!

            // Note: createMediaStreamSource disconnects the stream from default output in some browsers.
            // So we must connect it to destination to hear it.
            remoteSource.connect(audioContext.destination);
        }
    };

    // ICE Candidates
    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', {
                target: targetId,
                candidate: event.candidate,
                caller: socket.id
            });
        }
    };

    if (isInitiator) {
        // Create Offer
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('offer', { target: targetId, caller: socket.id, sdp: offer });
    } else {
        // Create Answer
        await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { target: targetId, caller: socket.id, sdp: answer });
    }
}

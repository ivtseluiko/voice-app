const socket = io();

// UI Elements
const overlay = document.getElementById('start-overlay');
const muteMsg = document.getElementById('mute-msg');
const visualizerCircle = document.getElementById('visualizer-circle');
const audioContainer = document.getElementById('audio-container');
const roomCounter = document.getElementById('room-counter');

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
        visualizerCircle.classList.add('muted');
        muteMsg.classList.remove('hidden');
    } else {
        visualizerCircle.classList.remove('muted');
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

// Colors: Ultra Bright Neon Palette
const colors = [
    [0, 255, 255],     // Cyan
    [255, 0, 255],     // Magenta
    [138, 43, 226],    // Blue Violet
    [50, 255, 50],     // Neon Green
    [255, 20, 147],    // Deep Pink
    [0, 191, 255]      // Deep Sky Blue
];

let currentIndex = 0;
let nextIndex = 1;
let interpolationFactor = 0;
let smoothedVolume = 0;

function animateVisualizer() {
    if (!analyser) return;

    requestAnimationFrame(animateVisualizer);

    // If muted, let CSS handle the state via .muted class
    // We explicitly return to avoid overriding CSS styles with JS styles this frame
    if (isMuted) return;

    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
    }
    const average = sum / dataArray.length;

    // SMOOTHING: Ultra Slower Lerp for creamy motion
    smoothedVolume += (average - smoothedVolume) * 0.08;

    // Scale
    const targetScale = 1 + (smoothedVolume / 150);

    // Color Transition
    // Very slow migration
    interpolationFactor += 0.002 + (smoothedVolume / 10000);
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

    // ABSTRACT JELLY BACKGROUND + COLOR
    // We update the linear-gradient part dynamicallly, keeping the radial highlights
    visualizerCircle.style.background = `
        radial-gradient(circle at 30% 20%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 20%),
        radial-gradient(circle at 70% 80%, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 30%),
        linear-gradient(135deg, ${color}, rgba(${r},${g},${b},0.8))
    `;

    // DYNAMIC BACKLIGHT: Boosted Spread
    const glowOpacity = 0.6 + (smoothedVolume / 80);
    const glowSpread = 50 + (smoothedVolume * 3);

    visualizerCircle.style.boxShadow = `
        inset 10px 10px 30px rgba(255,255,255,0.5), 
        inset -10px -10px 30px rgba(0,0,0,0.3),
        0 0 ${glowSpread}px rgba(${r}, ${g}, ${b}, ${glowOpacity}),
        0 0 ${glowSpread * 2.5}px rgba(${r}, ${g}, ${b}, ${glowOpacity * 0.6})
    `;
}

// 3. Signaling & Mesh Networking
function joinLobby() {
    socket.emit('join-room');
    if (roomCounter) roomCounter.classList.remove('hidden');
}

socket.on('room-count', (count) => {
    // Exact Russian Text Requested
    if (roomCounter) roomCounter.innerText = `Участников: ${count}`;
});

socket.on('user-connected', async (userId) => {
    console.log('User connected:', userId);
    await createPeerConnection(userId, true);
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
    if (peers[targetId]) return;

    const pc = new RTCPeerConnection(rtcConfig);
    peers[targetId] = pc;

    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        const audioEl = new Audio();
        audioEl.srcObject = remoteStream;
        audioEl.autoplay = true;
        audioContainer.appendChild(audioEl);

        if (audioContext) {
            const remoteSource = audioContext.createMediaStreamSource(remoteStream);
            remoteSource.connect(analyser);
            remoteSource.connect(audioContext.destination);
        }
    };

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
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('offer', { target: targetId, caller: socket.id, sdp: offer });
    } else {
        await pc.setRemoteDescription(new RTCSessionDescription(offerSdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { target: targetId, caller: socket.id, sdp: answer });
    }
}

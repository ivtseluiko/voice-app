const socket = io();
const myIdEl = document.getElementById('my-id');
const partnerIdInput = document.getElementById('partner-id');
const callBtn = document.getElementById('call-btn');
const hangupBtn = document.getElementById('hangup-btn');
const statusMsg = document.getElementById('status-msg');
const remoteAudio = document.getElementById('remote-audio');

let peerConnection;
let localStream;
let partnerId = null;

const rtcConfig = {
    iceServers: [
        {
            urls: 'stun:stun.l.google.com:19302'
        }
    ]
};

// 1. Socket Initialization
socket.on('connect', () => {
    myIdEl.innerText = socket.id;
    statusMsg.innerText = "Status: Connected to Server";
});

// 2. Button Listeners
callBtn.addEventListener('click', () => {
    const id = partnerIdInput.value;
    if (id && id !== socket.id) {
        partnerId = id;
        startCall(id);
    } else {
        alert("Please enter a valid Partner ID (different from yours).");
    }
});

hangupBtn.addEventListener('click', endCall);

// 3. WebRTC Functions
async function startCall(targetId) {
    statusMsg.innerText = `Calling ${targetId}...`;
    await createPeerConnection(targetId);

    // Create Offer
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    socket.emit('offer', {
        target: targetId,
        caller: socket.id,
        sdp: offer
    });

    toggleButtons(true);
}

async function handleOffer(payload) {
    statusMsg.innerText = `Incoming call from ${payload.caller}...`;
    partnerId = payload.caller;
    await createPeerConnection(partnerId);

    await peerConnection.setRemoteDescription(new RTCSessionDescription(payload.sdp));

    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);

    socket.emit('answer', {
        target: payload.caller,
        caller: socket.id,
        sdp: answer
    });

    toggleButtons(true);
}

async function handleAnswer(payload) {
    statusMsg.innerText = "Call Accepted";
    await peerConnection.setRemoteDescription(new RTCSessionDescription(payload.sdp));
}

async function handleIceCandidate(payload) {
    if (peerConnection) {
        try {
            await peerConnection.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch (e) {
            console.error('Error adding received ice candidate', e);
        }
    }
}

async function createPeerConnection(targetId) {
    // Get Local Stream if not already
    if (!localStream) {
        try {
            localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch (err) {
            console.error("Error accessing microphone:", err);
            alert("Could not access microphone. Please allow permissions.");
            return;
        }
    }

    peerConnection = new RTCPeerConnection(rtcConfig);

    // Add local stream tracks to connection
    localStream.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStream);
    });

    // Handle Socket events coming in
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('ice-candidate', {
                target: targetId,
                candidate: event.candidate
            });
        }
    };

    peerConnection.ontrack = (event) => {
        remoteAudio.srcObject = event.streams[0];
    };

    peerConnection.onconnectionstatechange = () => {
        if (peerConnection.connectionState === 'disconnected' ||
            peerConnection.connectionState === 'failed' ||
            peerConnection.connectionState === 'closed') {
            endCall();
        }
    };
}

function endCall() {
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }

    // We keep local stream active to avoid asking permissions again, or we could stop it.
    // Generally for a simple app keeping it involves less friction.

    partnerId = null;
    statusMsg.innerText = "Status: Call Ended";
    toggleButtons(false);
    remoteAudio.srcObject = null;
}

function toggleButtons(inCall) {
    callBtn.disabled = inCall;
    hangupBtn.disabled = !inCall;
    partnerIdInput.disabled = inCall;
}

// Socket Listeners for Signaling
socket.on('offer', handleOffer);
socket.on('answer', handleAnswer);
socket.on('ice-candidate', handleIceCandidate);

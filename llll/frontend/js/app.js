// Updated configuration layout to support standard dev hosts (localhost / 127.0.0.1)
const isLocalDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const CONSOLE_API_HOST = isLocalDevelopment ? 'http://localhost:5001/api' : '/api';

let authenticatedBearerToken = localStorage.getItem('hub_auth_token') || null;
let establishedActiveChatSessionId = null;
let speechSynthesisAudioEnabledState = false;
let interceptingAuthModalElementInstance = null;

const interfaceDom = {
    outputStream: document.getElementById('terminalOutputWrapperStream'),
    consoleInputForm: document.getElementById('consoleInterfaceFormEngine'),
    inputStringField: document.getElementById('studentConsoleFieldInput'),
    categoryBadgeDisplay: document.getElementById('activeCategoryDisplayTag'),
    historyLogsWrapper: document.getElementById('sessionHistoryBox'),
    ttsToggleElement: document.getElementById('ttsToggleBtn'),
    disconnectActionElement: document.getElementById('clearAuthSessionBtn'),
    loginForm: document.getElementById('loginActionFormPayload'),
    registrationForm: document.getElementById('registrationActionFormPayload'),
    telemetryUsers: document.getElementById('telemetryConnectedProfiles'),
    telemetryChats: document.getElementById('telemetryTotalDialoguesProcessed'),
    telemetryIntent: document.getElementById('telemetryPrimaryActiveIntentVector')
};

/**
 * Initializes security enforcer verification sequences.
 */
function verifySystemAuthenticationState() {
    if (!authenticatedBearerToken) {
        if (!interceptingAuthModalElementInstance) {
            interceptingAuthModalElementInstance = new bootstrap.Modal(document.getElementById('authGatewayEnforcerModal'), {
                backdrop: 'static',
                keyboard: false
            });
        }
        interceptingAuthModalElementInstance.show();
    } else {
        if (interceptingAuthModalElementInstance) interceptingAuthModalElementInstance.hide();
        loadHistoricalSystemSessions();
        executeTelemetrySync();
    }
}

/**
 * Renders structured markdown content directly to the layout canvas stream.
 */
function appendMessageBubbleNode(sourceLabel, structuralText) {
    if (!structuralText) return;
    const bubbleWrapper = document.createElement('div');
    bubbleWrapper.className = `bubble ${sourceLabel === 'student' ? 'bubble-student' : 'bubble-ai'}`;
    
    // Process markdown headers and bold syntax safely
    let managedMarkup = structuralText
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*?)\n/g, '<h4 class="h6 text-white mt-2">$1</h4>')
        .replace(/- (.*?)\n/g, '• $1<br>');

    bubbleWrapper.innerHTML = managedMarkup;
    interfaceDom.outputStream.appendChild(bubbleWrapper);
    interfaceDom.outputStream.scrollTop = interfaceDom.outputStream.scrollHeight;

    // Direct Text-to-Speech Engine interface hook mapping logic
    if (sourceLabel === 'ai' && speechSynthesisAudioEnabledState) {
        executeAudioSynthesis(structuralText.replace(/[*#]/g, ''));
    }
}

/**
 * Renders a procedural inline typing indicator element state box canvas.
 */
function toggleTypingIndicator(forceDisplayState) {
    const selectorId = 'systemInlineTypingIndicator';
    const presentInstance = document.getElementById(selectorId);
    
    if (forceDisplayState && !presentInstance) {
        const structuralIndicatorNode = document.createElement('div');
        structuralIndicatorNode.id = selectorId;
        structuralIndicatorNode.className = 'bubble bubble-ai typing-pulse';
        structuralIndicatorNode.innerHTML = `
            <div class="pulse-dot"></div>
            <div class="pulse-dot"></div>
            <div class="pulse-dot"></div>
        `;
        interfaceDom.outputStream.appendChild(structuralIndicatorNode);
        interfaceDom.outputStream.scrollTop = interfaceDom.outputStream.scrollHeight;
    } else if (!forceDisplayState && presentInstance) {
        presentInstance.remove();
    }
}

/**
 * Executes a network request to the backend API stream endpoint.
 */
async function submitConsoleQuery(messagePayloadString) {
    if (!messagePayloadString.trim()) return;
    
    appendMessageBubbleNode('student', messagePayloadString);
    interfaceDom.inputStringField.value = '';
    toggleTypingIndicator(true);

    try {
        const responseData = await fetch(`${CONSOLE_API_HOST}/chatsystem/message`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authenticatedBearerToken}`
            },
            body: JSON.stringify({
                userMessage: messagePayloadString,
                chatId: establishedActiveChatSessionId
            })
        });

        if (!responseData.ok) {
            toggleTypingIndicator(false);
            appendMessageBubbleNode('ai', `Server HTTP Error: Status ${responseData.status}. Check backend routing configurations.`);
            return;
        }

        const jsonDecodedResult = await responseData.json();
        toggleTypingIndicator(false);

        if (jsonDecodedResult.success) {
            establishedActiveChatSessionId = jsonDecodedResult.chatId || establishedActiveChatSessionId;
            const chatBotReply = jsonDecodedResult.reply || jsonDecodedResult.response;
            const chatCategory = jsonDecodedResult.category || "Active Thread";
            
            if (interfaceDom.categoryBadgeDisplay) {
                interfaceDom.categoryBadgeDisplay.textContent = `Aligned Intent: ${chatCategory}`;
            }
            appendMessageBubbleNode('ai', chatBotReply);
        } else {
            appendMessageBubbleNode('ai', `Processing Interruption Encountered: ${jsonDecodedResult.error}`);
        }
    } catch (networkExceptionError) {
        console.error("Fetch Error Details:", networkExceptionError);
        toggleTypingIndicator(false);
        appendMessageBubbleNode('ai', `Network connection failed. Make sure server is up on port 5001.`);
    }
}

async function executeTelemetrySync() {
    try {
        const rawLogs = await fetch(`${CONSOLE_API_HOST}/chat/admin/analytics`, {
            headers: { 'Authorization': `Bearer ${authenticatedBearerToken}` }
        });
        const operationalData = await rawLogs.json();
        if (operationalData.success && operationalData.metrics) {
            if (interfaceDom.telemetryUsers) interfaceDom.telemetryUsers.textContent = operationalData.metrics.connectedProfiles || 0;
            if (interfaceDom.telemetryChats) interfaceDom.telemetryChats.textContent = operationalData.metrics.totalDialoguesProcessed || 0;
            if (interfaceDom.telemetryIntent && operationalData.metrics.distribution?.length > 0) {
                interfaceDom.telemetryIntent.textContent = operationalData.metrics.distribution[0]._id;
            }
        }
    } catch (err) {
        console.warn('Telemetry metrics collection offline.');
    }
}

/**
 * Fetches the user's historical sessions.
 */
async function loadHistoricalSystemSessions() {
    try {
        const response = await fetch(`${CONSOLE_API_HOST}/chat/history`, {
            headers: { 'Authorization': `Bearer ${authenticatedBearerToken}` }
        });
        const payloadData = await response.json();
        if (payloadData.success && payloadData.sessions) {
            if (!interfaceDom.historyLogsWrapper) return;
            interfaceDom.historyLogsWrapper.innerHTML = '';
            if (payloadData.sessions.length === 0) {
                interfaceDom.historyLogsWrapper.innerHTML = '<div class="text-muted small p-2">No past logs tracking.</div>';
                return;
            }
            payloadData.sessions.forEach(session => {
                const sessionRowItemNode = document.createElement('div');
                sessionRowItemNode.className = 'p-2 mb-1 border rounded border-secondary border-opacity-10 small custom-history-track-btn text-truncate';
                sessionRowItemNode.style.cursor = 'pointer';
                sessionRowItemNode.innerHTML = `<i class="fa-regular fa-comments me-2 opacity-50"></i><strong>[${session.tag}]</strong> ${session.preview}`;
                sessionRowItemNode.addEventListener('click', () => {
                    establishedActiveChatSessionId = session.chatId;
                    interfaceDom.outputStream.innerHTML = `<div class="bubble bubble-ai">Session thread switched to tracker entry <strong>${session.chatId}</strong>. Processing history context frames.</div>`;
                    if (interfaceDom.categoryBadgeDisplay) interfaceDom.categoryBadgeDisplay.textContent = `Aligned Intent: ${session.tag}`;
                });
                interfaceDom.historyLogsWrapper.appendChild(sessionRowItemNode);
            });
        }
    } catch (error) {
        console.error('Session index restoration execution process fault:', error);
    }
}

function executeAudioSynthesis(cleanTextString) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const systemUtteranceInstance = new SpeechSynthesisUtterance(cleanTextString);
    systemUtteranceInstance.rate = 1.0;
    systemUtteranceInstance.pitch = 1.0;
    window.speechSynthesis.speak(systemUtteranceInstance);
}

if (interfaceDom.consoleInputForm) {
    interfaceDom.consoleInputForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const parametersPayload = interfaceDom.inputStringField.value;
        submitConsoleQuery(parametersPayload);
    });
}

document.querySelectorAll('.btn-chip-intent').forEach(elementPillNode => {
    elementPillNode.addEventListener('click', () => {
        const contextPayloadIntentString = elementPillNode.getAttribute('data-query');
        submitConsoleQuery(contextPayloadIntentString);
    });
});

if (interfaceDom.ttsToggleElement) {
    interfaceDom.ttsToggleElement.addEventListener('click', () => {
        speechSynthesisAudioEnabledState = !speechSynthesisAudioEnabledState;
        interfaceDom.ttsToggleElement.classList.toggle('btn-primary');
        interfaceDom.ttsToggleElement.classList.toggle('btn-outline-light');
        if (!speechSynthesisAudioEnabledState) window.speechSynthesis.cancel();
    });
}

if (interfaceDom.disconnectActionElement) {
    interfaceDom.disconnectActionElement.addEventListener('click', () => {
        localStorage.removeItem('hub_auth_token');
        authenticatedBearerToken = null;
        window.location.reload();
    });
}

if (interfaceDom.loginForm) {
    interfaceDom.loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${CONSOLE_API_HOST}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: document.getElementById('loginEmailField').value,
                    password: document.getElementById('loginPasswordField').value
                })
            });
            const data = await response.json();
            if (data.success) {
                localStorage.setItem('hub_auth_token', data.token);
                authenticatedBearerToken = data.token;
                verifySystemAuthenticationState();
            } else {
                alert(`Authentication Error: ${data.error}`);
            }
        } catch (err) {
            alert('Authentication pipeline validation fault.');
        }
    });
}

if (interfaceDom.registrationForm) {
    interfaceDom.registrationForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const response = await fetch(`${CONSOLE_API_HOST}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: document.getElementById('regName').value,
                    email: document.getElementById('regEmail').value,
                    password: document.getElementById('regPassword').value,
                    studentId: document.getElementById('regStudentId').value,
                    department: document.getElementById('regDept').value,
                    semester: document.getElementById('regSemester').value
                })
            });
            const data = await response.json();
            if (data.success) {
                localStorage.setItem('hub_auth_token', data.token);
                authenticatedBearerToken = data.token;
                verifySystemAuthenticationState();
            } else {
                alert(`Registry Fault: ${data.error}`);
            }
        } catch (err) {
            alert('Registration database sync error.');
        }
    });
}

window.addEventListener('DOMContentLoaded', verifySystemAuthenticationState);
document.addEventListener("DOMContentLoaded", () => {
    const isLoggedIn = localStorage.getItem("isLoggedIn") === "true"; 

    if (!isLoggedIn) {
        const authModalElement = document.getElementById('authGatewayEnforcerModal');
        if (authModalElement) {
            const authModal = new bootstrap.Modal(authModalElement);
            authModal.show();
        }
    }
});
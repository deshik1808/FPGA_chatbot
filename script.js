// ================================
// Configuration
// ================================
const CONFIG = {
    webhookUrl: 'https://n8n.srv1155211.hstgr.cloud/webhook/e3d93655-ca6f-435f-ae19-88d6e098de38',
    greetingMessage: "Hi there! I am Dharshan, your FPGA assistant. How can I assist you?",
    storageKeys: {
        theme: 'dharshan-theme',
        hasGreeted: 'dharshan-has-greeted'
    }
};

// ================================
// DOM Elements
// ================================
const elements = {
    themeToggle: document.getElementById('themeToggle'),
    chatContainer: document.getElementById('chatContainer'),
    welcomeScreen: document.getElementById('welcomeScreen'),
    messagesContainer: document.getElementById('messagesContainer'),
    messageInput: document.getElementById('messageInput'),
    sendButton: document.getElementById('sendButton')
};

// ================================
// Session ID Generator
// ================================
function generateSessionId() {
    // Generate a UUID v4 for unique session identification
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// ================================
// State
// ================================
let isWaitingForResponse = false;
let hasShownGreeting = false;
const sessionId = generateSessionId(); // Unique ID for this chat session

// ================================
// Theme Management
// ================================
function initTheme() {
    const savedTheme = localStorage.getItem(CONFIG.storageKeys.theme);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = savedTheme || (prefersDark ? 'dark' : 'light');
    setTheme(theme);
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(CONFIG.storageKeys.theme, theme);
    
    // Update theme-color meta tag for mobile browsers
    const themeColor = theme === 'dark' ? '#0d0d0d' : '#ffffff';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
}

// ================================
// Message Management
// ================================
function createMessageElement(content, role) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? 'Y' : 'D';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    const textP = document.createElement('p');
    textP.className = 'message-text';
    textP.textContent = content;
    
    contentDiv.appendChild(textP);
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    
    return messageDiv;
}

function createTypingIndicator() {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';
    messageDiv.id = 'typingIndicator';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'D';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    const typingDiv = document.createElement('div');
    typingDiv.className = 'typing-indicator';
    typingDiv.innerHTML = '<span></span><span></span><span></span>';
    
    contentDiv.appendChild(typingDiv);
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    
    return messageDiv;
}

function addMessage(content, role) {
    const messageElement = createMessageElement(content, role);
    elements.messagesContainer.appendChild(messageElement);
    scrollToBottom();
}

function showTypingIndicator() {
    const indicator = createTypingIndicator();
    elements.messagesContainer.appendChild(indicator);
    scrollToBottom();
}

function hideTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
        indicator.remove();
    }
}

function scrollToBottom() {
    requestAnimationFrame(() => {
        elements.chatContainer.scrollTop = elements.chatContainer.scrollHeight;
    });
}

// ================================
// Chat Functionality
// ================================
function showChatInterface() {
    elements.welcomeScreen.classList.add('hidden');
    elements.messagesContainer.classList.add('active');
}

function showGreetingMessage() {
    if (hasShownGreeting) return;
    
    hasShownGreeting = true;
    showChatInterface();
    addMessage(CONFIG.greetingMessage, 'assistant');
}

async function sendMessage(message) {
    if (!message.trim() || isWaitingForResponse) return;
    
    // Show chat interface if not already visible
    if (!hasShownGreeting) {
        showChatInterface();
        addMessage(CONFIG.greetingMessage, 'assistant');
        hasShownGreeting = true;
        
        // Small delay before showing user message
        await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    // Add user message
    addMessage(message, 'user');
    
    // Clear input
    elements.messageInput.value = '';
    elements.messageInput.style.height = 'auto';
    updateSendButton();
    
    // Show typing indicator
    isWaitingForResponse = true;
    showTypingIndicator();
    
    try {
        const response = await fetch(CONFIG.webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                sessionId: sessionId,
                message: message,
                timestamp: new Date().toISOString()
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        hideTypingIndicator();
        
        // Handle different response formats
        let assistantMessage = '';
        if (typeof data === 'string') {
            assistantMessage = data;
        } else if (data.output) {
            assistantMessage = data.output;
        } else if (data.message) {
            assistantMessage = data.message;
        } else if (data.response) {
            assistantMessage = data.response;
        } else if (data.text) {
            assistantMessage = data.text;
        } else {
            assistantMessage = JSON.stringify(data);
        }
        
        addMessage(assistantMessage, 'assistant');
        
    } catch (error) {
        console.error('Error sending message:', error);
        hideTypingIndicator();
        addMessage('Sorry, I encountered an error while processing your request. Please try again.', 'assistant');
    } finally {
        isWaitingForResponse = false;
    }
}

// ================================
// Input Handling
// ================================
function updateSendButton() {
    const hasText = elements.messageInput.value.trim().length > 0;
    elements.sendButton.disabled = !hasText || isWaitingForResponse;
}

function autoResizeTextarea() {
    const textarea = elements.messageInput;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

function handleInputKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!elements.sendButton.disabled) {
            sendMessage(elements.messageInput.value);
        }
    }
}

function handleInputFocus() {
    if (!hasShownGreeting) {
        showGreetingMessage();
    }
}

// ================================
// Suggestion Chips
// ================================
function handleChipClick(e) {
    const chip = e.target.closest('.chip');
    if (chip) {
        const query = chip.dataset.query;
        sendMessage(query);
    }
}

// ================================
// Visual Viewport API (Mobile Keyboard Handling)
// ================================
function initViewportHandling() {
    if ('visualViewport' in window) {
        window.visualViewport.addEventListener('resize', () => {
            // Adjust for mobile keyboard
            const viewportHeight = window.visualViewport.height;
            document.documentElement.style.setProperty('--viewport-height', `${viewportHeight}px`);
        });
    }
}

// ================================
// Event Listeners
// ================================
function initEventListeners() {
    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    // Input handling
    elements.messageInput.addEventListener('input', () => {
        updateSendButton();
        autoResizeTextarea();
    });
    elements.messageInput.addEventListener('keydown', handleInputKeydown);
    elements.messageInput.addEventListener('focus', handleInputFocus);
    
    // Send button
    elements.sendButton.addEventListener('click', () => {
        sendMessage(elements.messageInput.value);
    });
    
    // Suggestion chips
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', handleChipClick);
    });
    
    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem(CONFIG.storageKeys.theme)) {
            setTheme(e.matches ? 'dark' : 'light');
        }
    });
}

// ================================
// Initialization
// ================================
function init() {
    initTheme();
    initEventListeners();
    initViewportHandling();
    updateSendButton();
    
    // Focus input on desktop
    if (window.innerWidth >= 768) {
        elements.messageInput.focus();
    }
}

// Start the app
document.addEventListener('DOMContentLoaded', init);

// Global State
let allReleases = [];
let filteredReleases = [];
let currentFilterType = 'all';
let searchQuery = '';
let currentOpenItem = null;

// DOM Elements
const releasesGrid = document.getElementById('releases-grid');
const loadingContainer = document.getElementById('loading-container');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const typeFilters = document.getElementById('type-filters');
const refreshBtn = document.getElementById('refresh-btn');
const cacheBadge = document.getElementById('cache-badge');
const lastUpdatedText = document.getElementById('last-updated-text');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const shareTweetBtn = document.getElementById('share-tweet-btn');
const optimizeTweetBtn = document.getElementById('optimize-tweet-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const charWarning = document.getElementById('char-warning');
const modalUpdateType = document.getElementById('modal-update-type');
const modalUpdateDate = document.getElementById('modal-update-date');
const modalUpdatePreview = document.getElementById('modal-update-preview-text');

// ==========================================================================
// INITIALIZATION & EVENT LISTENERS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Load skeleton cards first
    renderSkeletons();
    
    // Fetch initial data
    fetchReleases();

    // Search Input Event
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFiltersAndSearch();
    });

    // Filter Chips Event
    typeFilters.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;

        // Update active class
        typeFilters.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        // Update filter state
        currentFilterType = chip.getAttribute('data-type');
        applyFiltersAndSearch();
    });

    // Refresh Button Event
    refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Modal Events
    closeModalBtn.addEventListener('click', closeComposerModal);
    cancelTweetBtn.addEventListener('click', closeComposerModal);
    tweetTextarea.addEventListener('input', updateCharCounter);
    optimizeTweetBtn.addEventListener('click', autoOptimizeTweet);
    shareTweetBtn.addEventListener('click', postTweet);

    // Close Modal on clicking outside the content
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeComposerModal();
        }
    });

    // Keyboard ESC to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            closeComposerModal();
        }
    });
});

// ==========================================================================
// DATA FETCHING & RENDERING
// ==========================================================================
async function fetchReleases(forceRefresh = false) {
    toggleLoading(true, forceRefresh);
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Failed to fetch updates: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (data.status === 'success') {
            allReleases = data.items;
            updateStatusHeader(data.source, data.updated_at);
            applyFiltersAndSearch();
        } else {
            alert(`Error: ${data.message}`);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        alert(`Error loading release notes. Please verify the Flask server is running.\n\nDetails: ${error.message}`);
    } finally {
        toggleLoading(false);
    }
}

function updateStatusHeader(source, updatedAt) {
    // Format timestamp
    const date = new Date(updatedAt);
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    
    lastUpdatedText.textContent = `Last synced: ${dateStr} at ${timeStr}`;
    
    // Update Badge
    cacheBadge.className = 'status-badge';
    if (source === 'live') {
        cacheBadge.classList.add('live');
        cacheBadge.textContent = 'Live Feed';
    } else if (source === 'cache') {
        cacheBadge.classList.add('cache');
        cacheBadge.textContent = 'Cached';
    } else {
        cacheBadge.textContent = 'Offline Backup';
    }
}

function toggleLoading(isLoading, isRefresh = false) {
    const icon = refreshBtn.querySelector('.refresh-icon');
    if (isLoading) {
        refreshBtn.disabled = true;
        icon.classList.add('spinning');
        
        if (isRefresh) {
            // Smoothly hide grid and show loading state
            releasesGrid.classList.add('hidden');
            emptyState.classList.add('hidden');
            loadingContainer.classList.remove('hidden');
        }
    } else {
        refreshBtn.disabled = false;
        icon.classList.remove('spinning');
        loadingContainer.classList.add('hidden');
    }
}

function renderSkeletons() {
    loadingContainer.innerHTML = '';
    // Create 6 skeleton cards
    for (let i = 0; i < 6; i++) {
        const skel = document.createElement('div');
        skel.className = 'skeleton-card';
        skel.innerHTML = `
            <div class="skeleton-shimmer"></div>
            <div class="card-header">
                <div class="skeleton-badge"></div>
                <div class="skeleton-date"></div>
            </div>
            <div style="flex: 1; margin: 1rem 0;">
                <div class="skeleton-text-line"></div>
                <div class="skeleton-text-line"></div>
                <div class="skeleton-text-line"></div>
                <div class="skeleton-text-line"></div>
            </div>
            <div class="skeleton-button"></div>
        `;
        loadingContainer.appendChild(skel);
    }
}

function applyFiltersAndSearch() {
    filteredReleases = allReleases.filter(item => {
        // 1. Filter by type
        const matchesType = currentFilterType === 'all' || item.type === currentFilterType;
        
        // 2. Filter by search query
        const textToSearch = `${item.date} ${item.type} ${item.text}`.toLowerCase();
        const matchesSearch = textToSearch.includes(searchQuery);
        
        return matchesType && matchesSearch;
    });
    
    renderReleases();
}

function renderReleases() {
    releasesGrid.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        releasesGrid.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    releasesGrid.classList.remove('hidden');
    
    filteredReleases.forEach(item => {
        const card = document.createElement('article');
        card.className = `release-card type-${item.type.toLowerCase()}`;
        
        card.innerHTML = `
            <div class="card-header">
                <span class="badge badge-${item.type.toLowerCase()}">${item.type}</span>
                <span class="card-date">
                    ${item.date}
                    <a href="${item.link}" target="_blank" class="card-link" title="Open official release notes page">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
                        </svg>
                    </a>
                </span>
            </div>
            <div class="card-body">
                ${item.html}
            </div>
            <div class="card-footer">
                <button class="btn btn-tweet" onclick="openComposerModal('${item.id}')">
                    <svg viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>Tweet Update</span>
                </button>
            </div>
        `;
        releasesGrid.appendChild(card);
    });
}

// ==========================================================================
// TWEET COMPOSER MODAL & CHAR LIMIT LOGIC
// ==========================================================================

// Global Twitter t.co Link Length constant (as of 2026/recent guidelines, it's 23 chars)
const T_CO_LINK_LENGTH = 23;

function getTweetLength(text) {
    // Find all URLs in the text
    const urlRegex = /https?:\/\/[^\s]+/g;
    let length = text.length;
    const matches = text.match(urlRegex);
    
    if (matches) {
        for (const match of matches) {
            // Subtract original URL length and add standard 23 chars
            length = length - match.length + T_CO_LINK_LENGTH;
        }
    }
    return length;
}

function openComposerModal(itemId) {
    const item = allReleases.find(r => r.id === itemId);
    if (!item) return;
    
    currentOpenItem = item;
    
    // Fill Modal elements
    modalUpdateType.className = `badge badge-${item.type.toLowerCase()}`;
    modalUpdateType.textContent = item.type;
    modalUpdateDate.textContent = item.date;
    modalUpdatePreview.textContent = item.text;
    
    // Set default Tweet text
    tweetTextarea.value = composeDefaultTweet(item);
    
    // Open modal
    tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    
    // Focus text area
    setTimeout(() => tweetTextarea.focus(), 50);
    
    updateCharCounter();
}

function closeComposerModal() {
    tweetModal.classList.add('hidden');
    document.body.style.overflow = ''; // Restore scrolling
    currentOpenItem = null;
}

function composeDefaultTweet(item) {
    const prefix = `📢 BigQuery Update (${item.type}) - ${item.date}:\n\n`;
    // We add double quotes around the text
    const descText = `"${item.text}"`;
    const suffix = `\n\nRead details: ${item.link}\n#BigQuery #GoogleCloud`;
    
    const totalRawLength = getTweetLength(prefix + descText + suffix);
    
    if (totalRawLength <= 280) {
        return prefix + descText + suffix;
    } else {
        // Automatically optimize/shorten the description text to fit
        const maxDescLength = 280 - getTweetLength(prefix + `""` + suffix) - 3; // subtract 3 for ...
        const truncatedDesc = item.text.substring(0, maxDescLength) + '...';
        return prefix + `"${truncatedDesc}"` + suffix;
    }
}

function updateCharCounter() {
    const text = tweetTextarea.value;
    const length = getTweetLength(text);
    
    charCount.textContent = length;
    
    // Color states for counter
    charCount.className = '';
    if (length > 280) {
        charCount.classList.add('error');
        charWarning.classList.remove('hidden');
        shareTweetBtn.disabled = true;
    } else if (length > 250) {
        charCount.classList.add('warning');
        charWarning.classList.add('hidden');
        shareTweetBtn.disabled = false;
    } else {
        charWarning.classList.add('hidden');
        shareTweetBtn.disabled = false;
    }
}

function autoOptimizeTweet() {
    if (!currentOpenItem) return;
    
    tweetTextarea.value = composeDefaultTweet(currentOpenItem);
    updateCharCounter();
    
    // Visual flash effect on text area to show it optimized
    tweetTextarea.style.borderColor = 'var(--primary)';
    setTimeout(() => {
        tweetTextarea.style.borderColor = 'rgba(255, 255, 255, 0.1)';
    }, 400);
}

function postTweet() {
    const text = tweetTextarea.value;
    const length = getTweetLength(text);
    
    if (length > 280) return;
    
    const xIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xIntentUrl, '_blank', 'noopener,noreferrer');
    
    closeComposerModal();
}

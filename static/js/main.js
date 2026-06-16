// Global State
let allReleases = [];
let filteredReleases = [];
let currentFilterType = 'all';
let searchQuery = '';
let currentOpenItem = null;
let lastSyncedTime = null;

// DOM Elements
const releasesGrid = document.getElementById('releases-grid');
const loadingContainer = document.getElementById('loading-container');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const typeFilters = document.getElementById('type-filters');
const refreshBtn = document.getElementById('refresh-btn');
const cacheBadge = document.getElementById('cache-badge');
const lastUpdatedText = document.getElementById('last-updated-text');
const exportBtn = document.getElementById('export-btn');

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
    // Theme Initialization
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
    }

    // Theme Toggle Event
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            document.body.classList.toggle('light-mode');
            const isLight = document.body.classList.contains('light-mode');
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
        });
    }

    // Load skeleton cards first
    renderSkeletons();
    
    // Fetch initial data
    fetchReleases();

    // Search Input Event
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        const clearSearchBtn = document.getElementById('clear-search-btn');
        if (clearSearchBtn) {
            if (searchQuery) {
                clearSearchBtn.classList.remove('hidden');
            } else {
                clearSearchBtn.classList.add('hidden');
            }
        }
        applyFiltersAndSearch();
    });

    // Clear Search Button Event
    const clearSearchBtn = document.getElementById('clear-search-btn');
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            searchQuery = '';
            clearSearchBtn.classList.add('hidden');
            applyFiltersAndSearch();
            searchInput.focus();
        });
    }

    // Reset Filters & Search Button (Empty State)
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', () => {
            searchInput.value = '';
            searchQuery = '';
            if (clearSearchBtn) clearSearchBtn.classList.add('hidden');
            
            currentFilterType = 'all';
            typeFilters.querySelectorAll('.chip').forEach(c => {
                if (c.getAttribute('data-type') === 'all') {
                    c.classList.add('active');
                } else {
                    c.classList.remove('active');
                }
            });
            applyFiltersAndSearch();
        });
    }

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

    // Export Button Event
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            exportFilteredReleasesToCSV();
        });
    }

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

    // Periodically refresh relative sync time display
    setInterval(refreshRelativeTime, 30000);

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        // Modal escape close
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            closeComposerModal();
            return;
        }

        // Input focus escape
        if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
            if (e.key === 'Escape' && document.activeElement === searchInput) {
                searchInput.value = '';
                searchQuery = '';
                if (clearSearchBtn) clearSearchBtn.classList.add('hidden');
                applyFiltersAndSearch();
                searchInput.blur();
            }
            return;
        }
        
        // Slash / shortcut
        if (e.key === '/') {
            e.preventDefault();
            searchInput.focus();
            const val = searchInput.value;
            searchInput.value = '';
            searchInput.value = val;
        }
        
        // Theme Toggle shortcut (T or D)
        if (e.key.toLowerCase() === 't' || e.key.toLowerCase() === 'd') {
            const toggle = document.getElementById('theme-toggle');
            if (toggle) toggle.click();
        }
    });
});

// ==========================================================================
// DATA FETCHING & RENDERING
// ==========================================================================
async function fetchReleases(forceRefresh = false) {
    toggleLoading(true, forceRefresh);
    if (forceRefresh) {
        showToast('Syncing release notes from Google...', 'info');
    }
    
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
            if (forceRefresh) {
                showToast('Updates synced successfully!', 'success');
            }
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
    lastSyncedTime = updatedAt;
    refreshRelativeTime();
    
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
    
    updateChipCounters();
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
        
        const highlightedHtml = highlightText(item.html, searchQuery);
        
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
                ${highlightedHtml}
            </div>
            <div class="card-footer">
                <button class="btn btn-tweet" onclick="openComposerModal('${item.id}')" title="Tweet update">
                    <svg viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>Tweet</span>
                </button>
                <button class="btn btn-copy" onclick="copyCardToClipboard('${item.id}', this)" title="Copy text summary to clipboard">
                    <svg class="copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    <span>Copy</span>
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

// ==========================================================================
// UTILITY FEATURES
// ==========================================================================

async function copyCardToClipboard(itemId, btn) {
    const item = allReleases.find(r => r.id === itemId);
    if (!item) return;

    try {
        await navigator.clipboard.writeText(item.text);
        
        // Visual feedback
        const origContent = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:0.95rem; height:0.95rem; color:#10b981;">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span style="color:#10b981;">Copied!</span>
        `;
        
        setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = origContent;
        }, 1500);
    } catch (err) {
        console.error('Clipboard copy failed:', err);
        alert('Could not copy text to clipboard automatically. Please copy it manually.');
    }
}

function exportFilteredReleasesToCSV() {
    if (filteredReleases.length === 0) {
        alert('There are no filtered releases to export.');
        return;
    }

    // Define CSV Headers
    const headers = ['Date', 'Type', 'Link', 'Release Text', 'Original HTML'];
    
    // Helper to escape values for CSV standard
    const escapeCSV = (val) => {
        if (val === null || val === undefined) return '';
        let strVal = String(val);
        // Replace inner double quotes with double-double quotes
        strVal = strVal.replace(/"/g, '""');
        // Wrap value in double quotes if it contains comma, double quotes, newline, carriage return
        if (strVal.includes(',') || strVal.includes('"') || strVal.includes('\n') || strVal.includes('\r')) {
            return `"${strVal}"`;
        }
        return strVal;
    };

    // Construct CSV content
    const csvRows = [];
    csvRows.push(headers.join(','));

    for (const item of filteredReleases) {
        const row = [
            escapeCSV(item.date),
            escapeCSV(item.type),
            escapeCSV(item.link),
            escapeCSV(item.text),
            escapeCSV(item.html)
        ];
        csvRows.push(row.join(','));
    }

    const csvContent = csvRows.join('\r\n');
    
    // Create download link and trigger it
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    // Format timestamp for filename
    const dateStr = new Date().toISOString().slice(0, 10);
    const filterStr = currentFilterType !== 'all' ? `_${currentFilterType.toLowerCase()}` : '';
    
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_releases_${dateStr}${filterStr}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // UX success toast
    showToast('CSV export started!', 'success');
}

// ==========================================================================
// UX UTILITY FUNCTIONS & IMPROVEMENTS
// ==========================================================================

function highlightText(htmlString, query) {
    if (!query) return htmlString;
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');
    
    const walk = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null, false);
    const nodesToReplace = [];
    let node;
    while (node = walk.nextNode()) {
        if (node.nodeValue.toLowerCase().includes(query)) {
            nodesToReplace.push(node);
        }
    }
    
    for (const textNode of nodesToReplace) {
        const parent = textNode.parentNode;
        if (parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE' || parent.tagName === 'MARK') continue;
        
        const text = textNode.nodeValue;
        const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
        const span = document.createElement('span');
        span.innerHTML = text.replace(regex, '<mark class="search-highlight">$1</mark>');
        
        while (span.firstChild) {
            parent.insertBefore(span.firstChild, textNode);
        }
        parent.removeChild(textNode);
    }
    return doc.body.innerHTML;
}

function escapeRegex(string) {
    return string.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function updateChipCounters() {
    const chips = typeFilters.querySelectorAll('.chip');
    chips.forEach(chip => {
        const type = chip.getAttribute('data-type');
        let count = 0;
        if (type === 'all') {
            count = allReleases.filter(item => {
                const textToSearch = `${item.date} ${item.type} ${item.text}`.toLowerCase();
                return textToSearch.includes(searchQuery);
            }).length;
        } else {
            count = allReleases.filter(item => {
                const matchesType = item.type === type;
                const textToSearch = `${item.date} ${item.type} ${item.text}`.toLowerCase();
                const matchesSearch = textToSearch.includes(searchQuery);
                return matchesType && matchesSearch;
            }).length;
        }
        
        const baseText = chip.getAttribute('data-base-text') || chip.textContent.replace(/\s*\(\d+\)/, '');
        if (!chip.getAttribute('data-base-text')) {
            chip.setAttribute('data-base-text', baseText);
        }
        chip.innerHTML = `<span>${baseText}</span> <span class="chip-count">${count}</span>`;
    });
}

function getRelativeTimeString(dateIsoString) {
    const date = new Date(dateIsoString);
    const now = new Date();
    const diffMs = now - date;
    const diffSecs = Math.round(diffMs / 1000);
    
    if (diffSecs < 60) {
        return 'just now';
    }
    
    const diffMins = Math.round(diffSecs / 60);
    if (diffMins < 60) {
        return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    }
    
    const diffHours = Math.round(diffMins / 60);
    if (diffHours < 24) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    }
    
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
}

function refreshRelativeTime() {
    if (!lastSyncedTime) return;
    const relativeStr = getRelativeTimeString(lastSyncedTime);
    
    const date = new Date(lastSyncedTime);
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    
    lastUpdatedText.textContent = `Synced: ${relativeStr}`;
    lastUpdatedText.title = `${dateStr} at ${timeStr}`;
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    
    let iconHtml = '';
    if (type === 'success') {
        iconHtml = `
            <svg class="toast-success-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;
    } else {
        iconHtml = `
            <svg class="toast-info-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
            </svg>
        `;
    }
    
    toast.innerHTML = `${iconHtml}<span>${message}</span>`;
    container.appendChild(toast);
    
    // Trigger slide-up fade-in animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Fade out and auto remove
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

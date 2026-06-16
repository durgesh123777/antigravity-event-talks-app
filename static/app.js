// Client-side Application Logic for BigQuery Release Pulse

document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let releases = [];
    let activeCategory = 'all';
    let searchQuery = '';

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const searchInput = document.getElementById('search-input');
    const filterPills = document.getElementById('filter-pills');
    const feedContainer = document.getElementById('feed-container');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const retryBtn = document.getElementById('retry-btn');
    const emptyState = document.getElementById('empty-state');
    const updatesGrid = document.getElementById('updates-grid');
    const toast = document.getElementById('toast');

    // Init App
    fetchReleases();

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleases);
    retryBtn.addEventListener('click', fetchReleases);
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        renderUpdates();
    });

    // Fetch releases from Python backend
    async function fetchReleases() {
        setLoading(true);
        try {
            const response = await fetch('/api/releases');
            const data = await response.json();
            
            if (data.success) {
                releases = data.releases;
                buildFilterPills();
                renderUpdates();
            } else {
                showError(data.error || 'Server failed to process the request.');
            }
        } catch (err) {
            showError('Network error. Make sure the Flask server is running.');
        } finally {
            setLoading(false);
        }
    }

    // Toggle Loading State
    function setLoading(isLoading) {
        if (isLoading) {
            refreshIcon.classList.add('spinning');
            refreshBtn.disabled = true;
            loadingState.classList.remove('hidden');
            updatesGrid.classList.add('hidden');
            errorState.classList.add('hidden');
            emptyState.classList.add('hidden');
        } else {
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
            loadingState.classList.add('hidden');
        }
    }

    // Show Error State
    function showError(msg) {
        errorMessage.textContent = msg;
        errorState.classList.remove('hidden');
        updatesGrid.classList.add('hidden');
        emptyState.classList.add('hidden');
    }

    // Build filter categories dynamically based on fetched content
    function buildFilterPills() {
        // Find unique categories from release notes
        const categories = new Set();
        releases.forEach(r => {
            if (r.category) categories.add(r.category.trim());
        });

        // Clear existing dynamic pills, leave only "All"
        filterPills.innerHTML = `<button class="pill ${activeCategory === 'all' ? 'active' : ''}" data-category="all">All</button>`;

        // Add dynamic categories
        Array.from(categories).sort().forEach(cat => {
            const button = document.createElement('button');
            button.className = `pill ${activeCategory === cat ? 'active' : ''}`;
            button.dataset.category = cat;
            button.textContent = cat;
            filterPills.appendChild(button);
        });

        // Attach event listeners to pills
        filterPills.querySelectorAll('.pill').forEach(pill => {
            pill.addEventListener('click', (e) => {
                filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
                e.target.classList.add('active');
                activeCategory = e.target.dataset.category;
                renderUpdates();
            });
        });
    }

    // Get matching CSS class for a category
    function getCategoryBadgeClass(category) {
        const cat = category.toLowerCase().trim();
        if (cat.includes('feature')) return 'badge-feature';
        if (cat.includes('issue') || cat.includes('bug') || cat.includes('break')) return 'badge-issue';
        if (cat.includes('deprecation') || cat.includes('warn') || cat.includes('notice')) return 'badge-deprecation';
        return 'badge-general';
    }

    // Render updates dynamically based on active filter and search query
    function renderUpdates() {
        // Filter elements
        const filtered = releases.filter(item => {
            const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
            const matchesSearch = searchQuery === '' || 
                item.plain_body.toLowerCase().includes(searchQuery) || 
                item.category.toLowerCase().includes(searchQuery) ||
                item.date.toLowerCase().includes(searchQuery);
            return matchesCategory && matchesSearch;
        });

        // Check empty states
        if (filtered.length === 0) {
            emptyState.classList.remove('hidden');
            updatesGrid.classList.add('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        updatesGrid.innerHTML = '';
        updatesGrid.classList.remove('hidden');

        // Create cards
        filtered.forEach((item, index) => {
            const card = document.createElement('article');
            card.className = 'update-card fade-in';
            card.style.animationDelay = `${index * 0.05}s`;

            const badgeClass = getCategoryBadgeClass(item.category);

            card.innerHTML = `
                <div>
                    <div class="card-meta">
                        <span class="date-stamp">${item.date}</span>
                        <span class="badge ${badgeClass}">${item.category}</span>
                    </div>
                    <div class="card-body">
                        ${item.body}
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn-card btn-copy" title="Copy reference link">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <rect x="8" y="2" width="8" height="4" rx="1" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
                        </svg>
                        Copy Link
                    </button>
                    <button class="btn-card btn-tweet" title="Share on Twitter/X">
                        <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        Tweet
                    </button>
                </div>
            `;

            // Attach event listeners to buttons inside this card
            card.querySelector('.btn-copy').addEventListener('click', () => copyToClipboard(item.link));
            card.querySelector('.btn-tweet').addEventListener('click', () => handleTweet(item));

            updatesGrid.appendChild(card);
        });
    }

    // Copy to clipboard helper
    function copyToClipboard(text) {
        if (!text) {
            showToast('No reference link available.');
            return;
        }
        navigator.clipboard.writeText(text).then(() => {
            showToast('Link copied to clipboard!');
        }).catch(() => {
            showToast('Failed to copy link.');
        });
    }

    // Show dynamic toast notification
    function showToast(message) {
        toast.textContent = message;
        toast.classList.remove('hidden');
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(-10px)';

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-50%) translateY(0)';
            setTimeout(() => toast.classList.add('hidden'), 300);
        }, 2500);
    }

    // Handle posting/tweeting the update
    function handleTweet(item) {
        const category = item.category.trim();
        const date = item.date.trim();
        const bodyText = item.plain_body.trim();
        const link = item.link;

        // Construct Tweet elements
        // Structure: 📢 BigQuery [Category] ([Date]): [Snippet] \n\nDocs: [URL] #GoogleCloud #BigQuery
        const prefix = `📢 BigQuery ${category} (${date}): `;
        const suffix = `\n\nDocs: ${link}\n#GoogleCloud #BigQuery`;
        
        // Calculate max allowed length for body snippet
        // X/Twitter standard limit is 280 characters.
        // A link is counted as exactly 23 characters regardless of length.
        const dummyLink = "https://t.co/xxxxxxxxxx";
        const fullTweetLayout = `${prefix}...${suffix.replace(link, dummyLink)}`;
        const layoutOverhead = fullTweetLayout.length;
        const maxSnippetLength = 280 - layoutOverhead;

        let snippet = bodyText;
        if (bodyText.length > maxSnippetLength) {
            snippet = bodyText.substring(0, maxSnippetLength - 3).trim() + '...';
        }

        const tweetContent = `${prefix}${snippet}${suffix}`;
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetContent)}`;

        // Open in new tab/window
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    }
});

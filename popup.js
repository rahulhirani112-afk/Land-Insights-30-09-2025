// Load all counties when popup opens
async function loadCounties() {
    try {
        const res = await fetch(chrome.runtime.getURL('all_counties.csv'));
        const text = await res.text();
        const counties = text
            .split("\n")
            .map(line => line.trim().replace(/^"|"$/g, ""))
            .filter(Boolean);
        
        const select = document.getElementById('countySelect');
        
        counties.forEach(county => {
            const option = document.createElement('option');
            option.value = county;
            option.textContent = county;
            select.appendChild(option);
        });
        
        document.getElementById('loading').style.display = 'none';
        document.getElementById('form').style.display = 'block';
        
    } catch (err) {
        console.error('Error loading counties:', err);
        document.getElementById('loading').textContent = 'Error loading counties. Please try again.';
        document.getElementById('loading').classList.add('error');
    }
}

// Handle Continue button click
document.getElementById('continueBtn').addEventListener('click', async () => {
    const selectedCounty = document.getElementById('countySelect').value;
    const useSpecific = document.getElementById('useSpecificCounty').checked;
    
    if (useSpecific && !selectedCounty) {
        alert('Please select a county when checkbox is enabled.');
        return;
    }
    
    // Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Send message to content script with user's choices
    chrome.tabs.sendMessage(tab.id, {
        action: 'startProcess',
        useSpecificCounty: useSpecific,
        selectedCounty: selectedCounty || null
    }, (response) => {
        if (chrome.runtime.lastError) {
            console.error('Error sending message:', chrome.runtime.lastError);
            alert('Error starting process. Please refresh the page and try again.');
        } else {
            // Close popup after starting
            window.close();
        }
    });
});

// Load counties on popup open
loadCounties();
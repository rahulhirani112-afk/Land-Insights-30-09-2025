console.log("🚀 Content script injected and running...");

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ---------- 🔁 County CSV Logic ----------
let selectedCounty = null;
let useSpecificCountyMode = false;

async function getAllCounties() {
    const res = await fetch(chrome.runtime.getURL('all_counties.csv'));
    const text = await res.text();
    return text
        .split("\n")
        .map(line => line.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
}

async function getProcessedCounties() {
    const res = await fetch(chrome.runtime.getURL("processedCounties.csv"));
    const text = await res.text();
    return text.split("\n")
        .map(line => line.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
}

async function addProcessedCounty(county) {
    const processed = await getProcessedCounties();
    processed.push(county);
    await chrome.storage.local.set({ processedCounties: processed });
}

async function getNextUnusedCounty() {
    const all = await getAllCounties();
    const processed = await getProcessedCounties();
    console.log("📍 Processed Counties:", processed);
    return all.find(county => !processed.includes(county));
}

// ---------- 🎯 Listen for popup message ----------
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startProcess') {
        console.log('📩 Received message from popup:', message);
        
        useSpecificCountyMode = message.useSpecificCounty;
        
        if (useSpecificCountyMode && message.selectedCounty) {
            // Use specific county selected by user
            selectedCounty = message.selectedCounty;
            console.log("✅ Using specific county:", selectedCounty);
            startAutomation();
        } else {
            // Use automated sequence (original logic)
            console.log("✅ Using automated sequence");
            startAutomatedSequence();
        }
        
        sendResponse({ success: true });
    }
    return true; // Keep message channel open
});

// ---------- 🧠 Automated Sequence (Original Logic) ----------
async function startAutomatedSequence() {
    selectedCounty = await getNextUnusedCounty();

    if (!selectedCounty) {
        alert("✅ All counties have been processed.");
        console.log("✅ No new county to process.");
        return;
    }

    console.log("📍 Selected County (auto):", selectedCounty);
    await addProcessedCounty(selectedCounty);

    startAutomation();
}

// ---------- 🚀 Start the automation process ----------
function startAutomation() {
    console.log("🚀 Starting automation for county:", selectedCounty);
    clickFilterAndExportButton();
}

// ---------- 🔄 Loader Functions ----------
function showLoader(message = "Processing...") {
    if (document.getElementById("custom-loading-spinner")) return;

    const loader = document.createElement("div");
    loader.id = "custom-loading-spinner";
    loader.style.position = "fixed";
    loader.style.top = "0";
    loader.style.left = "0";
    loader.style.width = "100vw";
    loader.style.height = "100vh";
    loader.style.backgroundColor = "rgba(0,0,0,0.4)";
    loader.style.display = "flex";
    loader.style.flexDirection = "column";
    loader.style.justifyContent = "center";
    loader.style.alignItems = "center";
    loader.style.zIndex = "999999";

    loader.innerHTML = `
        <div style="
            border: 8px solid #f3f3f3;
            border-top: 8px solid #3498db;
            border-radius: 50%;
            width: 60px;
            height: 60px;
            animation: spin 1s linear infinite;
        "></div>
        <div style="margin-top: 16px; font-size: 18px; color: white;">${message}</div>
    `;

    document.body.appendChild(loader);

    const style = document.createElement("style");
    style.innerHTML = `
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
    `;
    document.head.appendChild(style);
}

function hideLoader() {
    const loader = document.getElementById("custom-loading-spinner");
    if (loader) loader.remove();
}

async function runWithLoader(taskFunction, message = "Please wait...") {
    try {
        showLoader(message);
        const result = await taskFunction();
        return result;
    } catch (err) {
        console.error("❌ Task failed:", err);
        alert("❌ Task failed:\n" + err.message);
    } finally {
        hideLoader();
    }
}

// ---------- 🎯 Main Automation Steps ----------
async function clickFilterAndExportButton() {
    console.log('📤 EXPORT: Looking for "Filter & Export Parcels" button...');

    const selectors = ['button', 'div', 'span', 'a'];
    const targetText = "filter & export parcels";

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);

        for (const el of elements) {
            const text = el.textContent?.trim().toLowerCase();

            if (text === targetText && el.offsetParent !== null) {
                console.log(`📤 EXPORT: ✅ Found button with text: "${el.textContent.trim()}"`);

                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
                el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                el.dispatchEvent(new MouseEvent("click", { bubbles: true }));

                console.log('📤 EXPORT: ✅ Clicked "Filter & Export Parcels" button');
                await wait(3000);
                await runWithLoader(autoFillAndExport, "Waiting for 'Purchase Now' button...");
                return true;
            }
        }
    }

    console.warn('📤 EXPORT: ❌ "Filter & Export Parcels" button not found.');
    alert("❌ 'Filter & Export Parcels' button not found.");
    return false;
}

async function autoFillAndExport() {
    console.log("⏳ Checking for form elements...");

    const checkForm = setInterval(async () => {
        const countyInput = document.querySelector("input[placeholder*='county'], input[name*='county'], input[id*='county']");
        const acresInputs = document.querySelectorAll("input[placeholder*='acre'], input[name*='acre'], input[id*='acre']");
        const landUseSelect = document.querySelector("select[placeholder*='land'], select[name*='land'], select[id*='land']");
        const vacantToggle = document.querySelector("input[name*='vacamarketnt'], input[id*='vacant']");
        const landLockedToggle = document.querySelector("input[name*='locked'], input[id*='locked']");
        const slopeToggle = document.querySelector("input[name*='slope'], input[id*='slope']");
        const wetlandInput = document.querySelector("input[name*='wetland'], input[id*='wetland']");
        const floodInput = document.querySelector("input[name*='flood'], input[id*='flood']");
        const removeSlopeInput = document.querySelector("input[name*='removeSlope'], input[id*='removeSlope']");
        
        // 🆕 Ownership Min - Better selector
        const ownershipMinInput = Array.from(document.querySelectorAll("input[placeholder*='Min'], input[placeholder*='min']"))
            .find(input => {
                const parentText = input.closest("div")?.innerText || "";
                return parentText.includes("Ownership Length");
            });
        
        // 🆕 AI Market Toggle - Better selector
        const aiMarketCheckbox = Array.from(document.querySelectorAll("input[type='checkbox']"))
            .find(checkbox => {
                const label = checkbox.closest("div")?.innerText || "";
                return label.includes("Include AI Market Value Estimate") || label.includes("AI Market Value");
            });
        
        if (countyInput && acresInputs.length > 0) {
            clearInterval(checkForm);
            console.log("✅ Found form elements. Starting to fill slowly...");

            // --- County ---
            // Focus and clear the input first
            countyInput.focus();
            countyInput.click();
            await wait(300);
            
            // Set the value and trigger input event
            countyInput.value = selectedCounty;
            countyInput.dispatchEvent(new Event("input", { bubbles: true }));
            countyInput.dispatchEvent(new Event("change", { bubbles: true }));
            countyInput.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
            countyInput.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
            
            console.log("✍️ County typed:", selectedCounty);
            
            // Wait for dropdown to appear
            await wait(1500);

            // Try to find and click the dropdown option
            const dropdownOption = Array.from(document.querySelectorAll("li, div[role='option'], div[class*='option'], div[class*='item'], div[class*='menu'] > div"))
                .find(el => {
                    const text = el.innerText?.trim().replace(/^"|"$/g, "");
                    const isVisible = el.offsetParent !== null;
                    const matches = text && text.toLowerCase() === selectedCounty.trim().toLowerCase();
                    return isVisible && matches;
                });

            if (dropdownOption) {
                // Scroll into view and click
                dropdownOption.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                await wait(300);
                
                dropdownOption.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
                dropdownOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                dropdownOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                dropdownOption.dispatchEvent(new MouseEvent("click", { bubbles: true }));
                
                console.log(`✅ County selected from dropdown: ${selectedCounty}`);
            } else {
                console.warn(`⚠️ County not found in dropdown: ${selectedCounty}`);
                // Try pressing Enter as fallback
                countyInput.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter", keyCode: 13, which: 13 }));
                countyInput.dispatchEvent(new KeyboardEvent("keypress", { bubbles: true, key: "Enter", keyCode: 13, which: 13 }));
            }
            
            await wait(1500);

            // --- Min Acres ---
            if (acresInputs[0]) {
                acresInputs[0].value = "0.5";
                acresInputs[0].dispatchEvent(new Event("input", { bubbles: true }));
                console.log("✍️ Min Acres set: 0.5");
            }
            await wait(1000);

            // --- Land Use ---
            if (landUseSelect) {
                landUseSelect.value = "Invest";
                landUseSelect.dispatchEvent(new Event("change", { bubbles: true }));
                console.log("✍️ Land Use set: Invest");
            }
            await wait(1000);

            // --- Toggles ---
            if (vacantToggle && !vacantToggle.checked) {
                vacantToggle.click();
                console.log("✅ Vacant toggle clicked");
            }
            await wait(800);

            if (landLockedToggle && !landLockedToggle.checked) {
                landLockedToggle.click();
                console.log("✅ Land Locked toggle clicked");
            }
            await wait(800);

            if (slopeToggle && !slopeToggle.checked) {
                slopeToggle.click();
                console.log("✅ Slope toggle clicked");
            }
            await wait(800);

            // --- Numeric Fields ---
            if (wetlandInput) {
                wetlandInput.value = "20";
                wetlandInput.dispatchEvent(new Event("input", { bubbles: true }));
                console.log("✍️ Max Wetland set: 20");
            }
            await wait(800);

            if (floodInput) {
                floodInput.value = "20";
                floodInput.dispatchEvent(new Event("input", { bubbles: true }));
                console.log("✍️ Max Flood set: 20");
            }
            await wait(800);

            if (removeSlopeInput) {
                removeSlopeInput.value = "30";
                removeSlopeInput.dispatchEvent(new Event("input", { bubbles: true }));
                console.log("✍️ Remove Slope set: 30");
            }
            await wait(800);

            // --- Ownership Length Min ---
            if (ownershipMinInput) {
                ownershipMinInput.focus();
                ownershipMinInput.click();
                await wait(1000);
                
                const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
                nativeInputValueSetter.call(ownershipMinInput, "60");
                
                ownershipMinInput.dispatchEvent(new Event("input", { bubbles: true }));
                ownershipMinInput.dispatchEvent(new Event("change", { bubbles: true }));
                ownershipMinInput.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
                
                console.log("✍️ Ownership Min set: 60");
            } else {
                console.warn("⚠️ Ownership Min input not found");
            }
            await wait(800);

            // --- AI Market Value Estimate Checkbox ---
            if (aiMarketCheckbox) {
                if (!aiMarketCheckbox.checked) {
                    aiMarketCheckbox.focus();
                    await wait(200);
                    
                    aiMarketCheckbox.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                    aiMarketCheckbox.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                    aiMarketCheckbox.click();
                    aiMarketCheckbox.dispatchEvent(new Event("change", { bubbles: true }));
                    
                    console.log("✅ AI Market checkbox clicked");
                } else {
                    console.log("✅ AI Market checkbox already checked");
                }
            } else {
                console.warn("⚠️ AI Market checkbox not found");
            }

            console.log("⏳ Waiting 10 seconds before watching for Export...");
            await wait(10000);
            await runWithLoader(clickExportButton, "In Process...");
        }
    }, 1000);
}

async function clickExportButton() {
    console.log('📤 EXPORT: Looking for Export button...');
    const exportButtonSelectors = ['button', 'div', 'span', 'a'];

    for (const selector of exportButtonSelectors) {
        const buttons = document.querySelectorAll(selector);
        for (const button of buttons) {
            const text = button.textContent?.trim().toLowerCase() || '';
            
            if (text.startsWith("export")) {
                console.log(`📤 EXPORT: Found matching button with text "${button.textContent.trim()}"`);
                
                button.scrollIntoView({ behavior: 'smooth', block: 'center' });
                button.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
                button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                button.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                button.dispatchEvent(new MouseEvent("click", { bubbles: true }));

                console.log('📤 EXPORT: ✅ Clicked Export button', text);
                await wait(5000);
                
                if(text == 'export 0 parcels'){
                    handleError('0 Parcels Exist in current County');
                    return false;
                }
                clickPurchaseNowButton();
                return true;
            }
        }
    }

    console.warn('📤 EXPORT: ❌ Export button not found.');
    handleError('EXPORT Parcels Button not found on the page.');
    return false;
}

async function clickPurchaseNowButton() {
    console.log('🛒 STEP 2: Looking for "Purchase Now" button...');

    const selectors = ['button[title*="Purchase Now"]', 'a[title*="Purchase Now"]', 
                      'div[title*="Purchase Now"]', 'span[title*="Purchase Now"]',
                      'button', 'a', 'div', 'span'];

    for (const selector of selectors) {
        const buttons = document.querySelectorAll(selector);
        for (const button of buttons) {
            const text = button.textContent?.trim().toLowerCase() || '';
            const title = button.title?.trim().toLowerCase() || '';

            if ((text.includes('purchase now') || title.includes('purchase now')) && button.offsetParent !== null) {
                button.scrollIntoView({ behavior: 'smooth', block: 'center' });
                button.click();
                console.log('🛒 STEP 2: ✅ Clicked "Purchase Now" button');
                await wait(5000);
                clickPurchaseButton();
                return true;
            }
        }
    }

    console.warn('❌ STEP 2: "Purchase Now" button not found.');
    handleError('Purchase Now Button not found on the page.');
    return false;
}

async function clickPurchaseButton() {
    console.log('🛒 STEP 3: Looking for final "Purchase" button...');

    const selectors = ['button[title*="Purchase"]', 'a[title*="Purchase"]',
                      'div[title*="Purchase"]', 'span[title*="Purchase"]',
                      'button', 'a', 'div', 'span'];

    for (const selector of selectors) {
        const buttons = document.querySelectorAll(selector);
        for (const button of buttons) {
            const text = button.textContent?.trim().toLowerCase() || '';
            const title = button.title?.trim().toLowerCase() || '';

            if ((text === 'purchase' || title === 'purchase') && button.offsetParent !== null) {
                button.scrollIntoView({ behavior: 'smooth', block: 'center' });
                button.click();
                console.log('🛒 STEP 3: ✅ Clicked final "Purchase" button');
                await wait(5000);
                clickFinalContinueButton();
                return true;
            }
        }
    }

    console.warn('❌ STEP 3: "Purchase" button not found.');
    handleError('Purchase Button not found on the page.');
    return false;
}

async function clickFinalContinueButton() {
    console.log('➡️ STEP 4: Looking for "Continue" button...');

    const selectors = ['button[title*="Continue"]', 'a[title*="Continue"]',
                      'div[title*="Continue"]', 'span[title*="Continue"]',
                      'button', 'a', 'div', 'span'];

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
            const text = el.textContent?.trim().toLowerCase() || '';
            const title = el.title?.trim().toLowerCase() || '';

            if ((text === 'continue' || title === 'continue') && el.offsetParent !== null) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.click();
                console.log('✅ STEP 4: "Continue" button clicked');
                await wait(20000);
                await runWithLoader(clickDownloadCSVButton, "In Process...'");
                return true;
            }
        }
    }

    console.warn('❌ STEP 4: "Continue" button not found.');
    handleError('Continue Button not found on the page.');
    return false;
}

async function clickDownloadCSVButton() {
    console.log('➡️ STEP 5: Looking for "Download Clean Parcels" button...');

    const selectors = ['button[title*="Download Clean Parcels"]', 'a[title*="Download Clean Parcels"]',
                      'div[title*="Download Clean Parcels"]', 'span[title*="Download Clean Parcels"]',
                      'button', 'a', 'div', 'span'];

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
            const text = el.textContent?.trim().toLowerCase() || '';
            const title = el.title?.trim().toLowerCase() || '';

            if ((text.includes('download clean parcels') || title.includes('download clean parcels')) && el.offsetParent !== null) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.click();
                console.log('✅ STEP 5: Download Clean Parcels button clicked');
                await wait(2000);
                return true;
            }
        }
    }

    console.warn('❌ STEP 5: Download Clean Parcels button not found.');
    handleError('Download Clean Parcels Button not found on the page.');
    return false;
}

function handleError(details = '') {
    const message = `❌ ERROR: Step failed → ${details}`;
    console.error(message);
    alert(message);
}

console.log("✅ Content script loaded. Waiting for popup trigger...");
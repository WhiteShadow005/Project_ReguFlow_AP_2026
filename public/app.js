// ReguFlow / SymbioLink Frontend Application Logic
// B2B Industrial Byproduct Exchange & Impact Engine

// Application Global State
const state = {
  activeCompanyId: 'comp_tata_steel',
  activeTab: 'tabMarketplace',
  listings: [],
  deals: [],
  impact: null,
  filterType: 'ALL',
  filterCategory: '',
  searchQuery: '',
  charts: {
    material: null,
    timeline: null
  }
};

// Company directory mapping for quick lookups
const companyLookup = {
  'comp_tata_steel': { name: 'Tata Steel Jamshedpur Works', city: 'Jamshedpur', state: 'Jharkhand' },
  'comp_prism_cement': { name: 'Prism Green Cement Ltd (Chaibasa)', city: 'Chaibasa', state: 'Jharkhand' },
  'comp_ntpc_power': { name: 'NTPC Super Thermal Power (Ramagundam)', city: 'Ramagundam', state: 'Telangana' },
  'comp_ultratech_cement': { name: 'UltraTech Cement (Awarpur Works)', city: 'Chandrapur', state: 'Maharashtra' },
  'comp_ril_hazira': { name: 'Reliance Petrochemicals Complex (Hazira)', city: 'Surat', state: 'Gujarat' },
  'comp_ecoplast_regrind': { name: 'EcoPlast Circular Recyclers', city: 'Ankleshwar', state: 'Gujarat' },
  'comp_aarti_ind': { name: 'Aarti Industries Dahej SEZ', city: 'Bharuch', state: 'Gujarat' },
  'comp_dahej_solvents': { name: 'Gujarat Clean Green Solvents Recovery', city: 'Dahej', state: 'Gujarat' }
};

// DOM Content Loaded Handler
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  fetchAllData();
});

// Toast notification helper
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const bgClass = type === 'success' 
    ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' 
    : type === 'info'
    ? 'bg-blue-950/90 border-blue-500/50 text-blue-200'
    : 'bg-rose-950/90 border-rose-500/50 text-rose-200';

  toast.className = `pointer-events-auto flex items-center space-x-2 px-4 py-3 rounded-xl border shadow-xl text-xs font-semibold backdrop-blur transition-all duration-300 transform translate-y-2 opacity-0 ${bgClass}`;
  toast.innerHTML = `
    <span class="w-2 h-2 rounded-full ${type === 'success' ? 'bg-emerald-400' : type === 'info' ? 'bg-blue-400' : 'bg-rose-400'}"></span>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Initialize UI Event Listeners
function initEventListeners() {
  // Company Switcher
  const companySelector = document.getElementById('companySelector');
  if (companySelector) {
    companySelector.addEventListener('change', (e) => {
      state.activeCompanyId = e.target.value;
      const compName = companyLookup[state.activeCompanyId]?.name || 'Platform Admin';
      showToast(`Switched perspective to: ${compName}`, 'info');
      fetchAllData();
    });
  }

  // Navigation Tabs
  const navTabs = document.querySelectorAll('.nav-tab');
  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = tab.dataset.tab;
      switchTab(targetTab);
    });
  });

  // Type Filters in Marketplace
  const typeBtns = document.querySelectorAll('.filter-type-btn');
  typeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      typeBtns.forEach(b => {
        b.classList.remove('bg-emerald-600', 'text-white', 'shadow');
        b.classList.add('text-slate-300');
      });
      btn.classList.add('bg-emerald-600', 'text-white', 'shadow');
      btn.classList.remove('text-slate-300');
      state.filterType = btn.dataset.type;
      renderListings();
    });
  });

  // Category Filter
  const filterCategory = document.getElementById('filterCategory');
  if (filterCategory) {
    filterCategory.addEventListener('change', (e) => {
      state.filterCategory = e.target.value;
      renderListings();
    });
  }

  // Search Input
  const inputSearchMarket = document.getElementById('inputSearchMarket');
  if (inputSearchMarket) {
    inputSearchMarket.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.toLowerCase();
      renderListings();
    });
  }

  // Seed Demo Data Button
  const btnSeedDemo = document.getElementById('btnSeedDemo');
  if (btnSeedDemo) {
    btnSeedDemo.addEventListener('click', async () => {
      try {
        btnSeedDemo.disabled = true;
        btnSeedDemo.classList.add('opacity-60');
        const res = await fetch('/api/seed', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          showToast('Demo scenario reset to initial state!', 'success');
          if (typeof confetti === 'function') {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.1 } });
          }
          await fetchAllData();
        }
      } catch (err) {
        showToast('Reset failed: ' + err.message, 'error');
      } finally {
        btnSeedDemo.disabled = false;
        btnSeedDemo.classList.remove('opacity-60');
      }
    });
  }

  // Refresh Deals Button
  const btnRefreshDeals = document.getElementById('btnRefreshDeals');
  if (btnRefreshDeals) {
    btnRefreshDeals.addEventListener('click', () => {
      fetchDeals();
      showToast('Exchange deals refreshed', 'info');
    });
  }

  // Modals Close handlers
  const btnCloseMatchmaker = document.getElementById('btnCloseMatchmaker');
  const btnCloseMatchmakerBtn = document.getElementById('btnCloseMatchmakerBtn');
  const modalMatchmaker = document.getElementById('modalMatchmaker');
  if (btnCloseMatchmaker) btnCloseMatchmaker.addEventListener('click', () => modalMatchmaker.classList.add('hidden'));
  if (btnCloseMatchmakerBtn) btnCloseMatchmakerBtn.addEventListener('click', () => modalMatchmaker.classList.add('hidden'));

  const btnCloseCertificate = document.getElementById('btnCloseCertificate');
  const btnCloseCertModal = document.getElementById('btnCloseCertModal');
  const modalCertificate = document.getElementById('modalCertificate');
  if (btnCloseCertificate) btnCloseCertificate.addEventListener('click', () => modalCertificate.classList.add('hidden'));
  if (btnCloseCertModal) btnCloseCertModal.addEventListener('click', () => modalCertificate.classList.add('hidden'));

  // Post Listing Modal Handlers
  const btnOpenNewListing = document.getElementById('btnOpenNewListing');
  const btnCloseNewListing = document.getElementById('btnCloseNewListing');
  const btnCancelListing = document.getElementById('btnCancelListing');
  const modalNewListing = document.getElementById('modalNewListing');
  const formNewListing = document.getElementById('formNewListing');

  if (btnOpenNewListing) btnOpenNewListing.addEventListener('click', () => modalNewListing.classList.remove('hidden'));
  if (btnCloseNewListing) btnCloseNewListing.addEventListener('click', () => modalNewListing.classList.add('hidden'));
  if (btnCancelListing) btnCancelListing.addEventListener('click', () => modalNewListing.classList.add('hidden'));

  if (formNewListing) {
    formNewListing.addEventListener('submit', async (e) => {
      e.preventDefault();
      const listingType = formNewListing.elements['listingType'].value;
      const title = document.getElementById('inputTitle').value;
      const material = document.getElementById('inputMaterial').value;
      const category = document.getElementById('inputCategory').value;
      const quantity = Number(document.getElementById('inputQuantity').value);
      const pricePerTon = Number(document.getElementById('inputPrice').value);
      const frequency = document.getElementById('inputFrequency').value;

      const newListing = {
        _id: 'L_' + Date.now().toString().slice(-4),
        title,
        type: listingType,
        material,
        category,
        quantity,
        unit: 'Tons',
        pricePerTon,
        frequency,
        company: state.activeCompanyId || 'comp_tata_steel',
        createdAt: new Date().toISOString()
      };

      state.listings.unshift(newListing);
      modalNewListing.classList.add('hidden');
      formNewListing.reset();
      showToast('Circular resource listing published!', 'success');
      renderListings();
    });
  }
}

// Switch Active Tab
function switchTab(tabId) {
  state.activeTab = tabId;
  const navTabs = document.querySelectorAll('.nav-tab');
  navTabs.forEach(tab => {
    if (tab.dataset.tab === tabId) {
      tab.classList.add('active-tab', 'border-emerald-500', 'text-emerald-400');
      tab.classList.remove('border-transparent', 'text-slate-400');
    } else {
      tab.classList.remove('active-tab', 'border-emerald-500', 'text-emerald-400');
      tab.classList.add('border-transparent', 'text-slate-400');
    }
  });

  const tabPanes = document.querySelectorAll('.tab-pane');
  tabPanes.forEach(pane => {
    if (pane.id === tabId) {
      pane.classList.remove('hidden');
    } else {
      pane.classList.add('hidden');
    }
  });

  if (tabId === 'tabAnalytics') {
    renderCharts();
  }
}

// Fetch All Initial Data
async function fetchAllData() {
  await Promise.all([
    fetchImpactAggregate(),
    fetchListings(),
    fetchDeals()
  ]);
}

// Fetch Aggregate Impact
async function fetchImpactAggregate() {
  try {
    const url = state.activeCompanyId 
      ? `/api/impact/aggregate?companyId=${state.activeCompanyId}`
      : '/api/impact/aggregate';
    const res = await fetch(url);
    const data = await res.json();
    state.impact = data;

    // Update KPI UI
    document.getElementById('kpiWasteDiverted').innerText = Number(data.totalWasteDivertedTons || 0).toLocaleString('en-IN');
    document.getElementById('kpiCo2Avoided').innerText = Number(data.netCo2AvoidedTons || 0).toLocaleString('en-IN');
    document.getElementById('kpiWaterSaved').innerText = Number(data.waterSavedLitres || 0).toLocaleString('en-IN');
    document.getElementById('kpiEconomicSavings').innerText = (Number(data.economicSavingsLakhs) || (Number(data.economicSavingsInr || 0) / 100000)).toFixed(1);
    
    if (document.getElementById('kpiLandfillVol')) {
      document.getElementById('kpiLandfillVol').innerText = `${Number(data.landfillVolumeSavedM3 || 0).toFixed(1)} m³`;
    }
    if (document.getElementById('kpiTrees')) {
      document.getElementById('kpiTrees').innerText = Number(data.treesEquivalent || 0).toLocaleString('en-IN');
    }

    if (state.activeTab === 'tabAnalytics') {
      renderCharts();
    }
  } catch (err) {
    console.error('Failed to fetch impact aggregate:', err);
  }
}

// Fetch Listings
async function fetchListings() {
  try {
    const res = await fetch('/api/listings');
    const data = await res.json();
    state.listings = data.listings || [];
    const countBadge = document.getElementById('badgeListingsCount');
    if (countBadge) countBadge.innerText = state.listings.length;
    renderListings();
  } catch (err) {
    console.error('Failed to fetch listings:', err);
  }
}

// Fetch Deals
async function fetchDeals() {
  try {
    const res = await fetch('/api/deals');
    const data = await res.json();
    state.deals = data.deals || [];
    const countBadge = document.getElementById('badgeDealsCount');
    if (countBadge) countBadge.innerText = state.deals.length;
    renderDeals();
  } catch (err) {
    console.error('Failed to fetch deals:', err);
  }
}

// Render Listings Grid
function renderListings() {
  const grid = document.getElementById('listingsGrid');
  if (!grid) return;

  let filtered = [...state.listings];

  // Filter by Type
  if (state.filterType !== 'ALL') {
    filtered = filtered.filter(item => item.type === state.filterType);
  }

  // Filter by Category
  if (state.filterCategory) {
    filtered = filtered.filter(item => item.category === state.filterCategory);
  }

  // Filter by Search Query
  if (state.searchQuery) {
    filtered = filtered.filter(item => {
      const text = `${item.title} ${item.material} ${item.category} ${item.subType || ''}`.toLowerCase();
      return text.includes(state.searchQuery);
    });
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-16 text-center text-slate-500 bg-slate-900/40 border border-slate-800 rounded-2xl">
        <svg class="w-10 h-10 mx-auto text-slate-600 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <p class="text-sm font-semibold text-slate-400">No byproduct listings match criteria</p>
        <p class="text-xs text-slate-500 mt-1">Try resetting filters or post a new resource offer</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const isSupply = item.type === 'SUPPLY';
    const compObj = typeof item.company === 'object' ? item.company : (companyLookup[item.company] || { name: item.company || 'Industrial Conglomerate' });
    const compName = compObj?.name || 'Industrial Partner';
    const compCity = compObj?.location?.city || compObj?.city || 'India Industrial Corridor';

    const factorBadge = item.category === 'Industrial Slag' ? '800 kg CO₂e / T'
      : item.category === 'Fly Ash' ? '800 kg CO₂e / T'
      : item.category === 'Polymers/Scrap' ? '1,500 kg CO₂e / T'
      : item.category === 'Chemical Solvents' ? '650 kg CO₂e + 1,200L H₂O / T'
      : 'Circular Resource';

    return `
      <div class="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 hover:shadow-xl hover:shadow-emerald-950/20 group">
        <div>
          <!-- Type & Category Tag -->
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="px-2.5 py-1 text-[11px] font-bold rounded-lg ${isSupply ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'} flex items-center space-x-1">
              <span>${isSupply ? '🟢 SURPLUS BYPRODUCT' : '🔵 RAW MATERIAL NEED'}</span>
            </span>
            <span class="text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
              ${item.category || 'General'}
            </span>
          </div>

          <!-- Title & Specs -->
          <h3 class="text-base font-bold text-white group-hover:text-emerald-300 transition line-clamp-1">${item.title}</h3>
          <p class="text-xs text-slate-400 mt-1 flex items-center space-x-1">
            <svg class="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
            <span>${compName} (${compCity})</span>
          </p>

          <!-- Key Metrics Pills -->
          <div class="grid grid-cols-2 gap-2 mt-4 text-xs">
            <div class="bg-slate-800/60 p-2.5 rounded-xl border border-slate-800">
              <span class="text-slate-400 text-[10px] block uppercase font-medium">Quantity Available</span>
              <span class="font-bold text-slate-200 text-sm">${item.quantity} ${item.unit || 'Tons'}</span>
              <span class="text-[10px] text-emerald-400 block">${item.frequency || 'Continuous'}</span>
            </div>
            <div class="bg-slate-800/60 p-2.5 rounded-xl border border-slate-800">
              <span class="text-slate-400 text-[10px] block uppercase font-medium">Indicative Price</span>
              <span class="font-bold text-slate-200 text-sm">₹${(item.pricePerTon || 850).toLocaleString('en-IN')}<span class="text-xs text-slate-400">/T</span></span>
              <span class="text-[10px] text-slate-400 block font-mono">Total: ₹${((item.quantity || 100) * (item.pricePerTon || 850)).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <!-- ESG Potential Badge -->
          <div class="mt-3 py-1.5 px-2.5 rounded-lg bg-emerald-950/40 border border-emerald-900/50 flex items-center justify-between text-[11px] text-emerald-300">
            <span class="flex items-center space-x-1">
              <svg class="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              <span>Avoids ${factorBadge}</span>
            </span>
            <span class="font-semibold text-emerald-400">BRSR Ready</span>
          </div>
        </div>

        <!-- Action Button: Find Circular Matches -->
        <div class="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between">
          <span class="text-[11px] text-slate-400 font-mono">ID: ${item._id}</span>
          <button onclick="openMatchmaker('${item._id}')" class="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-700/20 transition active:scale-95">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            <span>⚡ Find Circular Matches</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// Render Deals List with Stepper
function renderDeals() {
  const list = document.getElementById('dealsList');
  if (!list) return;

  if (state.deals.length === 0) {
    list.innerHTML = `
      <div class="py-16 text-center text-slate-500 bg-slate-900/40 border border-slate-800 rounded-2xl">
        <p class="text-sm font-semibold text-slate-400">No B2B resource deals found</p>
        <p class="text-xs text-slate-500 mt-1">Matches you initiate from the Marketplace board will appear here</p>
      </div>
    `;
    return;
  }

  list.innerHTML = state.deals.map(deal => {
    const isVerified = deal.status === 'DELIVERED_VERIFIED';
    const isDispatched = deal.status === 'LOGISTICS_DISPATCHED';
    const isNegotiation = deal.status === 'IN_NEGOTIATION';
    const isInitiated = deal.status === 'INITIATED';

    const supplier = typeof deal.supplierCompany === 'object' ? deal.supplierCompany?.name : (companyLookup[deal.supplierCompany]?.name || deal.supplierCompany);
    const buyer = typeof deal.buyerCompany === 'object' ? deal.buyerCompany?.name : (companyLookup[deal.buyerCompany]?.name || deal.buyerCompany);

    // Stepper status flags
    const s1Active = true;
    const s2Active = isNegotiation || isDispatched || isVerified;
    const s3Active = isDispatched || isVerified;
    const s4Active = isVerified;

    return `
      <div class="bg-slate-900/90 border ${isVerified ? 'border-emerald-500/40 bg-emerald-950/10' : 'border-slate-800'} rounded-2xl p-5 transition space-y-4">
        
        <!-- Deal Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div>
            <div class="flex items-center space-x-2">
              <span class="text-sm font-mono font-bold text-white">${deal.dealCode || deal._id}</span>
              <span class="px-2.5 py-0.5 text-xs font-bold rounded-full ${
                isVerified ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                isDispatched ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                isNegotiation ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              }">${deal.status}</span>
            </div>
            <div class="text-xs text-slate-400 mt-0.5">
              <span>Initiated: ${new Date(deal.createdAt || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
              <span class="mx-1">•</span>
              <span>Category: ${deal.materialCategory || 'Industrial'}</span>
            </div>
          </div>

          <!-- Total Financial Value -->
          <div class="sm:text-right">
            <span class="text-xs text-slate-400 block font-medium">Contract Value</span>
            <span class="text-lg font-extrabold text-slate-100">₹${(deal.totalValue || (deal.quantity * deal.pricePerTon) || 0).toLocaleString('en-IN')}</span>
            <span class="text-[11px] text-slate-400 block">${deal.quantity} ${deal.unit || 'Tons'} @ ₹${deal.pricePerTon}/T</span>
          </div>
        </div>

        <!-- Transfer Parties Flow -->
        <div class="bg-slate-850/80 p-3 rounded-xl border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
          <div class="flex items-center space-x-2">
            <div class="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">S</div>
            <div>
              <span class="text-[10px] text-slate-400 block uppercase">Supplier (Surplus Generator)</span>
              <span class="font-bold text-slate-200">${supplier}</span>
            </div>
          </div>

          <div class="flex items-center space-x-2 text-slate-500">
            <span class="text-[10px] font-mono">${deal.logistics?.distanceKm || 42.5} km Haul</span>
            <svg class="w-5 h-5 text-emerald-400 hidden md:block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
          </div>

          <div class="flex items-center space-x-2">
            <div class="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">B</div>
            <div>
              <span class="text-[10px] text-slate-400 block uppercase">Buyer (Circular Beneficiary)</span>
              <span class="font-bold text-slate-200">${buyer}</span>
            </div>
          </div>
        </div>

        <!-- 4-Stage Visual Stepper Tracker -->
        <div class="py-2">
          <div class="grid grid-cols-4 gap-2 text-center text-[11px] font-medium">
            
            <!-- Step 1 -->
            <div class="flex flex-col items-center">
              <div class="w-7 h-7 rounded-full flex items-center justify-center font-bold ${s1Active ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20' : 'bg-slate-800 text-slate-400'}">✓</div>
              <span class="mt-1 text-slate-200 font-semibold">Initiated</span>
              <span class="text-[9px] text-slate-400">Synergy Paired</span>
            </div>

            <!-- Step 2 -->
            <div class="flex flex-col items-center">
              <div class="w-7 h-7 rounded-full flex items-center justify-center font-bold ${s2Active ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20' : 'bg-slate-800 text-slate-400'}">${s2Active ? '✓' : '2'}</div>
              <span class="mt-1 ${s2Active ? 'text-slate-200 font-semibold' : 'text-slate-500'}">Escrow Handshake</span>
              <span class="text-[9px] text-slate-400">Terms Agreed</span>
            </div>

            <!-- Step 3 -->
            <div class="flex flex-col items-center">
              <div class="w-7 h-7 rounded-full flex items-center justify-center font-bold ${s3Active ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20' : 'bg-slate-800 text-slate-400'}">${s3Active ? '✓' : '3'}</div>
              <span class="mt-1 ${s3Active ? 'text-slate-200 font-semibold' : 'text-slate-500'}">Dispatched</span>
              <span class="text-[9px] text-slate-400">Carrier Gate Pass</span>
            </div>

            <!-- Step 4 -->
            <div class="flex flex-col items-center">
              <div class="w-7 h-7 rounded-full flex items-center justify-center font-bold ${s4Active ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20' : 'bg-slate-800 text-slate-400'}">${s4Active ? '✓' : '4'}</div>
              <span class="mt-1 ${s4Active ? 'text-emerald-400 font-bold' : 'text-slate-500'}">Verified & Sealed</span>
              <span class="text-[9px] text-slate-400">Weighbridge & BRSR</span>
            </div>

          </div>
        </div>

        <!-- Logistics Specs & Action Buttons -->
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
          <div class="flex items-center space-x-2 text-xs text-slate-400">
            ${isVerified ? `
              <span class="flex items-center space-x-1 text-emerald-400 font-medium">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                <span>Weighbridge Slip #${deal.verification?.weighbridgeSlipNumber || 'WB-94218'} Verified</span>
              </span>
            ` : isDispatched ? `
              <span class="flex items-center space-x-1 text-purple-300">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" /></svg>
                <span>Vehicle: ${deal.logistics?.vehicleNumber || 'JH-05-CD-4912'} (In Transit)</span>
              </span>
            ` : isNegotiation ? `
              <span class="flex items-center space-x-1 text-amber-300">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                <span>Escrow Funded (₹${(deal.totalValue || 0).toLocaleString('en-IN')})</span>
              </span>
            ` : `
              <span class="text-slate-400">Ready for mutual commercial terms confirmation</span>
            `}
          </div>

          <!-- Dynamic State Actions -->
          <div class="flex items-center space-x-2">
            ${isInitiated ? `
              <button onclick="advanceDealStatus('${deal._id}', 'IN_NEGOTIATION')" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow transition active:scale-95">
                🤝 Simulate Escrow Handshake
              </button>
            ` : isNegotiation ? `
              <button onclick="advanceDealStatus('${deal._id}', 'LOGISTICS_DISPATCHED')" class="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow transition active:scale-95">
                🚚 Dispatch Consignment
              </button>
            ` : isDispatched ? `
              <button onclick="advanceDealStatus('${deal._id}', 'DELIVERED_VERIFIED')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition active:scale-95">
                ⚖️ Verify Weighbridge & Seal
              </button>
            ` : `
              <button onclick="openCertificateModal('${deal._id}')" class="px-3.5 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-300 text-xs font-semibold shadow transition active:scale-95 flex items-center space-x-1">
                <svg class="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                <span>📜 View SEBI BRSR Certificate</span>
              </button>
            `}
          </div>
        </div>

      </div>
    `;
  }).join('');
}

// Open Algorithmic Matchmaker Modal
async function openMatchmaker(listingId) {
  const modal = document.getElementById('modalMatchmaker');
  const targetDetails = document.getElementById('matchTargetDetails');
  const targetTitle = document.getElementById('matchTargetTitle');
  const container = document.getElementById('matchesContainer');

  modal.classList.remove('hidden');
  targetTitle.innerText = 'Calculating circular symbiosis pairs...';
  targetDetails.innerHTML = '<span class="animate-pulse">Loading listing telemetry...</span>';
  container.innerHTML = `
    <div class="py-12 text-center text-slate-500">
      <div class="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mx-auto mb-3"></div>
      <p class="text-xs">Running Haversine distance, volume ratio & purity compatibility weights...</p>
    </div>
  `;

  try {
    const res = await fetch(`/api/match/${listingId}`);
    const data = await res.json();
    const target = data.targetListing || {};
    const matches = data.matches || [];

    targetTitle.innerText = `Synergies for: ${target.title || target.material}`;
    targetDetails.innerHTML = `
      <div><strong>Material:</strong> ${target.material} (${target.category})</div>
      <div><strong>Volume:</strong> ${target.quantity} ${target.unit || 'Tons'}</div>
      <div><strong>Found Synergies:</strong> <span class="text-emerald-400 font-bold">${matches.length} Candidates</span></div>
    `;

    if (matches.length === 0) {
      container.innerHTML = `
        <div class="py-12 text-center text-slate-400">
          <p class="text-sm font-semibold">No active reciprocal listings within 300km corridor</p>
          <p class="text-xs text-slate-500 mt-1">Try broadening procurement specifications or adding reciprocal demands</p>
        </div>
      `;
      return;
    }

    container.innerHTML = matches.map(match => {
      const co2Tons = (match.potentialCo2SavingsKg / 1000).toFixed(1);
      return `
        <div class="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4.5 space-y-3 hover:border-emerald-500/50 transition">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center space-x-2">
                <h4 class="text-sm font-bold text-white">${match.title}</h4>
                <span class="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300">
                  ${match.company?.distanceKm || 42.5} km away
                </span>
              </div>
              <p class="text-xs text-slate-400 mt-0.5">Partner: <strong class="text-slate-200">${match.company?.name}</strong> (${match.company?.city || 'Industrial Corridor'})</p>
            </div>

            <!-- Circular Match Score Dial Badge -->
            <div class="text-right">
              <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex flex-col items-center justify-center text-white shadow-lg shadow-emerald-900/30">
                <span class="text-sm font-extrabold leading-none">${match.matchScore}%</span>
                <span class="text-[9px] uppercase tracking-wider font-semibold opacity-90">Match</span>
              </div>
            </div>
          </div>

          <!-- Factor Breakdown Progress Bars -->
          <div class="grid grid-cols-3 gap-2 text-[11px] pt-1">
            <div>
              <div class="flex justify-between text-slate-400 mb-1">
                <span>Material</span>
                <span class="font-mono text-slate-200">${match.factors?.materialCompatibility || 100}%</span>
              </div>
              <div class="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-500 rounded-full" style="width: ${match.factors?.materialCompatibility || 100}%"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-slate-400 mb-1">
                <span>Proximity</span>
                <span class="font-mono text-slate-200">${match.factors?.distanceScore || 85}%</span>
              </div>
              <div class="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div class="h-full bg-teal-500 rounded-full" style="width: ${match.factors?.distanceScore || 85}%"></div>
              </div>
            </div>

            <div>
              <div class="flex justify-between text-slate-400 mb-1">
                <span>Volume</span>
                <span class="font-mono text-slate-200">${match.factors?.volumeScore || 90}%</span>
              </div>
              <div class="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div class="h-full bg-sky-500 rounded-full" style="width: ${match.factors?.volumeScore || 90}%"></div>
              </div>
            </div>
          </div>

          <!-- Environmental & Economic Synergy Projection -->
          <div class="bg-slate-900/60 p-2.5 rounded-lg flex items-center justify-between text-xs">
            <span class="text-emerald-400 flex items-center space-x-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
              <span>Potential Abatement: <strong>${co2Tons} t CO₂e</strong></span>
            </span>
            <span class="text-amber-400 font-semibold font-mono">
              +${match.costAdvantagePercent || 35}% Cost Advantage
            </span>
          </div>

          <!-- Action Button: Create Deal -->
          <div class="pt-1 flex justify-end">
            <button onclick="createDealFromMatch('${target._id}', '${match.listingId}', '${match.company?._id}', '${target.material}', '${target.category}', ${target.quantity})" class="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-700/30 transition flex items-center justify-center space-x-1.5 active:scale-95">
              <span>🚀 Initiate B2B Transfer Deal</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<div class="py-12 text-center text-rose-400 text-xs">Match calculation failed: ${err.message}</div>`;
  }
}

// Create Deal from Match
async function createDealFromMatch(targetId, matchedId, matchedCompanyId, material, category, quantity) {
  try {
    const payload = {
      targetListingId: targetId,
      matchedListingId: matchedId,
      supplierCompanyId: state.activeCompanyId || 'comp_tata_steel',
      buyerCompanyId: matchedCompanyId || 'comp_prism_cement',
      material: material || 'Industrial Slag',
      materialCategory: category || 'Industrial Slag',
      quantity: quantity || 500,
      pricePerTon: 850
    };

    const res = await fetch('/api/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      document.getElementById('modalMatchmaker').classList.add('hidden');
      showToast(`Deal ${data.deal?.dealCode} initiated successfully!`, 'success');
      
      if (typeof confetti === 'function') {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      }

      await fetchDeals();
      await fetchImpactAggregate();
      switchTab('tabDeals');
    } else {
      showToast('Failed to create deal: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Network error creating deal: ' + err.message, 'error');
  }
}

// Advance Deal Status in Deterministic State Machine
async function advanceDealStatus(dealId, newStatus) {
  try {
    let endpoint = `/api/deals/${dealId}/status`;
    let method = 'PATCH';
    let body = { status: newStatus };

    if (newStatus === 'IN_NEGOTIATION') {
      endpoint = `/api/deals/${dealId}/simulate-escrow`;
      method = 'POST';
      body = {};
    } else if (newStatus === 'LOGISTICS_DISPATCHED') {
      body = {
        status: newStatus,
        vehicleNumber: 'JH-05-CD-4912',
        transporterName: 'GreenFreight Corridor Logistics Ltd',
        gatePassNumber: 'GP-2026-JH-' + Math.floor(1000 + Math.random() * 9000),
        notes: 'Commercial terms finalized. Simulated escrow locked in RBI sandbox.'
      };
    } else if (newStatus === 'DELIVERED_VERIFIED') {
      body = {
        status: newStatus,
        verifiedTonnage: 500,
        tareWeightTons: 15.2,
        weighbridgeSlipNumber: 'WB-' + Math.floor(10000 + Math.random() * 90000),
        weighbridgeLocation: 'Inbound Automated Weighbridge Scale #1',
        notes: 'Weighbridge gross & tare weights verified against digital gate pass.'
      };
    }

    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();

    if (data.success) {
      showToast(`Deal advanced to: ${newStatus}!`, 'success');
      if (newStatus === 'DELIVERED_VERIFIED' && typeof confetti === 'function') {
        confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } });
      }
      await fetchDeals();
      await fetchImpactAggregate();
    } else {
      showToast('Status update failed: ' + data.error, 'error');
    }
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// Open SEBI BRSR Certificate Modal
async function openCertificateModal(dealId) {
  const modal = document.getElementById('modalCertificate');
  const certBody = document.getElementById('certBodyContent');
  const certBadge = document.getElementById('certBadgeNumber');
  const certSeal = document.getElementById('certSealHash');

  modal.classList.remove('hidden');
  certBody.innerHTML = '<div class="text-center py-8">Generating verifiable cryptographic certificate...</div>';

  try {
    const res = await fetch(`/api/impact/certificate/${dealId}`);
    const data = await res.json();

    if (!data.success || !data.certificate) {
      certBody.innerHTML = `<div class="text-rose-600 py-4">Unable to generate certificate: ${data.error || 'Deal not yet delivered'}</div>`;
      return;
    }

    const cert = data.certificate;
    certBadge.innerText = cert.certificateId || 'BRSR-2026-CERT';
    certSeal.innerText = `Digital Stamp: ${cert.digitalVerificationProof?.sha256CertificateStamp?.slice(0, 32)}...`;

    certBody.innerHTML = `
      <!-- Certificate Parties Box -->
      <div class="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div>
          <span class="text-[10px] uppercase font-bold text-slate-400 block">Surplus Supplier Entity</span>
          <p class="font-bold text-slate-800 text-sm">${cert.parties?.supplier?.name}</p>
          <p class="text-[11px] text-slate-500 font-mono">${cert.parties?.supplier?.registrationNumber || 'CIN Registered'}</p>
          <p class="text-[11px] text-slate-500">${cert.parties?.supplier?.city || ''}</p>
        </div>
        <div>
          <span class="text-[10px] uppercase font-bold text-slate-400 block">Offtaking Beneficiary Entity</span>
          <p class="font-bold text-slate-800 text-sm">${cert.parties?.buyer?.name}</p>
          <p class="text-[11px] text-slate-500 font-mono">${cert.parties?.buyer?.registrationNumber || 'CIN Registered'}</p>
          <p class="text-[11px] text-slate-500">${cert.parties?.buyer?.city || ''}</p>
        </div>
      </div>

      <!-- Verified Cargo Details -->
      <div class="bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl">
        <h4 class="font-bold text-emerald-900 mb-2">Verified Circular Resource Consignment</h4>
        <div class="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span class="text-slate-500 block text-[10px]">Material</span>
            <span class="font-bold text-slate-800">${cert.exchangeSummary?.material}</span>
          </div>
          <div>
            <span class="text-slate-500 block text-[10px]">Verified Net Quantity</span>
            <span class="font-bold text-emerald-700">${cert.exchangeSummary?.quantityTons} Tons</span>
          </div>
          <div>
            <span class="text-slate-500 block text-[10px]">Weighbridge Slip</span>
            <span class="font-mono text-slate-700">${cert.digitalVerificationProof?.weighbridgeSlipNumber || 'WB-94218'}</span>
          </div>
        </div>
      </div>

      <!-- Life Cycle Analysis Impact Metrics -->
      <div>
        <h4 class="font-bold text-slate-900 mb-2">Scope 3 Emission Abatement & ESG Ledger (ISO 14044 LCA)</h4>
        <div class="grid grid-cols-3 gap-3">
          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span class="text-[10px] text-slate-400 block">Gross Avoided CO₂e</span>
            <span class="text-base font-extrabold text-slate-800">${(cert.environmentalAuditBreakdown?.grossCo2eAvoidedKg / 1000).toFixed(1)} t</span>
            <span class="text-[10px] text-slate-500 block">Virgin material offset</span>
          </div>
          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span class="text-[10px] text-slate-400 block">Freight Transit Deduction</span>
            <span class="text-base font-extrabold text-rose-600">-${(cert.environmentalAuditBreakdown?.freightEmissionKg / 1000).toFixed(2)} t</span>
            <span class="text-[10px] text-slate-500 block">Haulage emissions</span>
          </div>
          <div class="p-3 bg-emerald-100 rounded-xl border border-emerald-300">
            <span class="text-[10px] text-emerald-800 font-bold block">Net Scope 3 Credit</span>
            <span class="text-base font-extrabold text-emerald-800">${cert.environmentalAuditBreakdown?.netScope3AbatedTons || (cert.environmentalAuditBreakdown?.netCo2eAvoidedKg / 1000).toFixed(1)} t CO₂e</span>
            <span class="text-[10px] text-emerald-700 font-medium block">Audited Offset</span>
          </div>
        </div>
      </div>

      <!-- Cryptographic Proof & QR -->
      <div class="p-3 bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-[11px]">
        <div>
          <span class="font-bold text-slate-700 block">Digital Verification Hash</span>
          <span class="font-mono text-[10px] text-slate-500 break-all">${cert.digitalVerificationProof?.sha256CertificateStamp}</span>
        </div>
        <div class="w-16 h-16 bg-white border border-slate-300 p-1 rounded flex items-center justify-center shrink-0 ml-3">
          <svg class="w-14 h-14 text-slate-800" viewBox="0 0 24 24" fill="currentColor">
            <path d="M2 2h8v8H2zM4 4v4h4V4zm10-2h8v8h-8zm2 2v4h4V4zM2 14h8v8H2zm2 2v4h4v-4zm10 4h2v2h-2zm4 0h2v2h-2zm-4-4h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2z"/>
          </svg>
        </div>
      </div>
    `;
  } catch (err) {
    certBody.innerHTML = `<div class="text-rose-600 py-4">Error loading certificate: ${err.message}</div>`;
  }
}

// Render Interactive Analytics Charts using Chart.js
function renderCharts() {
  if (!state.impact) return;

  // Chart 1: Material Distribution (Doughnut)
  const ctxMaterial = document.getElementById('chartMaterialBreakdown')?.getContext('2d');
  if (ctxMaterial) {
    if (state.charts.material) state.charts.material.destroy();

    const breakdown = state.impact.materialBreakdown || [
      { category: 'Industrial Slag', tons: 800 },
      { category: 'Fly Ash', tons: 450 },
      { category: 'Polymers/Scrap', tons: 170.5 }
    ];

    state.charts.material = new Chart(ctxMaterial, {
      type: 'doughnut',
      data: {
        labels: breakdown.map(b => b.category),
        datasets: [{
          data: breakdown.map(b => b.tons),
          backgroundColor: ['#10b981', '#06b6d4', '#f59e0b', '#8b5cf6'],
          borderColor: '#0f172a',
          borderWidth: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', font: { family: 'Inter', size: 11 } }
          }
        }
      }
    });
  }

  // Chart 2: Emissions Avoidance Trajectory (Line/Area)
  const ctxTimeline = document.getElementById('chartTimeline')?.getContext('2d');
  if (ctxTimeline) {
    if (state.charts.timeline) state.charts.timeline.destroy();

    const timeline = state.impact.timeline || [
      { month: 'Jan', tons: 800, co2Avoided: 640 },
      { month: 'Feb', tons: 450, co2Avoided: 360 },
      { month: 'Mar', tons: 170.5, co2Avoided: 184.2 }
    ];

    state.charts.timeline = new Chart(ctxTimeline, {
      type: 'line',
      data: {
        labels: timeline.map(t => t.month),
        datasets: [
          {
            label: 'Net CO₂e Abated (t)',
            data: timeline.map(t => t.co2Avoided),
            borderColor: '#14b8a6',
            backgroundColor: 'rgba(20, 184, 166, 0.15)',
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#14b8a6',
            pointRadius: 4
          },
          {
            label: 'Waste Diverted (Tonnes)',
            data: timeline.map(t => t.tons),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.05)',
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#10b981',
            pointRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { color: 'rgba(51, 65, 85, 0.3)' }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: 'rgba(51, 65, 85, 0.3)' }, ticks: { color: '#94a3b8' } }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', font: { family: 'Inter', size: 11 } }
          }
        }
      }
    });
  }
}

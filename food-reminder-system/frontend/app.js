// Global Variables
let allFoods = [];
let currentFilter = 'all';

// DOM Elements
const addFoodForm = document.getElementById('addFoodForm');
const foodList = document.getElementById('foodList');
const notification = document.getElementById('notification');
const filterTabs = document.querySelectorAll('.filter-tab');
const editModal = document.getElementById('editModal');
const editFoodForm = document.getElementById('editFoodForm');
const closeModal = document.querySelector('.close');

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 App initialized');
    setupEventListeners();
    setMinMaxDates();
    loadFoods();
    
    // Auto-check notifications every hour
    setInterval(checkNotifications, 3600000);
});

// Setup Event Listeners
function setupEventListeners() {
    // Add Food Form Submit
    addFoodForm.addEventListener('submit', handleAddFood);
    
    // Edit Food Form Submit
    editFoodForm.addEventListener('submit', handleEditFood);
    
    // Filter Tabs
    filterTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            currentFilter = this.dataset.filter;
            filterTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            renderFoods();
        });
    });
    
    // Check Notifications Button
    document.getElementById('checkNotificationsBtn').addEventListener('click', checkNotifications);
    
    // Refresh Button
    document.getElementById('refreshBtn').addEventListener('click', loadFoods);
    
    // Close Modal
    closeModal.addEventListener('click', function() {
        editModal.classList.remove('show');
    });
    
    // Close modal on outside click
    window.addEventListener('click', function(event) {
        if (event.target === editModal) {
            editModal.classList.remove('show');
        }
    });
}

// Set Min/Max Dates for Inputs
function setMinMaxDates() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('expiryDate').setAttribute('min', today);
    document.getElementById('purchaseDate').setAttribute('max', today);
}

// Load Foods from Firestore
function loadFoods() {
    showLoading();
    
    db.collection('foods')
        .doc(USER_ID)
        .collection('items')
        .orderBy('expiryDate', 'asc')
        .onSnapshot(
            (snapshot) => {
                allFoods = [];
                snapshot.forEach((doc) => {
                    allFoods.push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
                console.log(`📦 Loaded ${allFoods.length} food items`);
                renderFoods();
                updateStatistics();
            },
            (error) => {
                console.error('❌ Error loading foods:', error);
                showNotification('Error loading foods: ' + error.message, 'error');
                hideLoading();
            }
        );
}

// Render Foods
function renderFoods() {
    const filteredFoods = getFilteredFoods();
    updateFilterCounts();
    
    if (filteredFoods.length === 0) {
        foodList.innerHTML = `
            <div class="empty-state">
                <p>📭 No food items found. Add your first item above!</p>
            </div>
        `;
        return;
    }
    
    foodList.innerHTML = filteredFoods.map(food => createFoodCard(food)).join('');
}

// Create Food Card HTML
function createFoodCard(food) {
    const expiryDate = food.expiryDate.toDate();
    const daysLeft = calculateDaysLeft(expiryDate);
    const status = getStatus(daysLeft);
    
    return `
        <div class="food-item ${status.class}">
            <div class="food-header">
                <h3>${escapeHtml(food.name)}</h3>
                <span class="status-badge ${status.class}">${status.text}</span>
            </div>
            
            <div class="food-details">
                ${food.category ? `<p>📁 <strong>Category:</strong> ${escapeHtml(food.category)}</p>` : ''}
                ${food.quantity ? `<p>📊 <strong>Quantity:</strong> ${escapeHtml(food.quantity)}</p>` : ''}
                <p>📍 <strong>Location:</strong> ${escapeHtml(food.location)}</p>
                <p>📅 <strong>Expiry Date:</strong> ${formatDate(expiryDate)}</p>
                
                <p class="highlight" style="color: ${status.color}">
                    ${status.icon} ${getDaysText(daysLeft)}
                </p>
                
                ${food.notes ? `<div class="food-notes">📝 ${escapeHtml(food.notes)}</div>` : ''}
            </div>
            
            <div class="food-actions">
                <button class="btn btn-edit" onclick="openEditModal('${food.id}')">
                    ✏️ Edit
                </button>
                <button class="btn btn-delete" onclick="deleteFood('${food.id}', '${escapeHtml(food.name)}')">
                    🗑️ Delete
                </button>
            </div>
        </div>
    `;
}

// Get Filtered Foods
function getFilteredFoods() {
    if (currentFilter === 'all') return allFoods;
    
    return allFoods.filter(food => {
        const daysLeft = calculateDaysLeft(food.expiryDate.toDate());
        const status = getStatus(daysLeft);
        return status.class === currentFilter;
    });
}

// Update Filter Counts
function updateFilterCounts() {
    const counts = { all: allFoods.length, fresh: 0, warning: 0, expired: 0 };
    
    allFoods.forEach(food => {
        const daysLeft = calculateDaysLeft(food.expiryDate.toDate());
        const status = getStatus(daysLeft);
        counts[status.class]++;
    });
    
    document.getElementById('countAll').textContent = counts.all;
    document.getElementById('countFresh').textContent = counts.fresh;
    document.getElementById('countWarning').textContent = counts.warning;
    document.getElementById('countExpired').textContent = counts.expired;
}

// Update Statistics
function updateStatistics() {
    const stats = { total: allFoods.length, fresh: 0, warning: 0, expired: 0 };
    
    allFoods.forEach(food => {
        const daysLeft = calculateDaysLeft(food.expiryDate.toDate());
        const status = getStatus(daysLeft);
        
        if (status.class === 'fresh') stats.fresh++;
        else if (status.class === 'warning') stats.warning++;
        else if (status.class === 'expired') stats.expired++;
    });
    
    document.getElementById('totalItems').textContent = stats.total;
    document.getElementById('freshItems').textContent = stats.fresh;
    document.getElementById('warningItems').textContent = stats.warning;
    document.getElementById('expiredItems').textContent = stats.expired;
}

// Handle Add Food
async function handleAddFood(e) {
    e.preventDefault();
    
    const foodData = {
        name: document.getElementById('foodName').value,
        category: document.getElementById('category').value,
        expiryDate: firebase.firestore.Timestamp.fromDate(
            new Date(document.getElementById('expiryDate').value)
        ),
        purchaseDate: document.getElementById('purchaseDate').value 
            ? firebase.firestore.Timestamp.fromDate(new Date(document.getElementById('purchaseDate').value))
            : firebase.firestore.Timestamp.now(),
        quantity: document.getElementById('quantity').value,
        location: document.getElementById('location').value,
        notes: document.getElementById('notes').value,
        createdAt: firebase.firestore.Timestamp.now()
    };
    
    try {
        await db.collection('foods')
            .doc(USER_ID)
            .collection('items')
            .add(foodData);
        
        showNotification('✅ Food item added successfully!', 'success');
        addFoodForm.reset();
    } catch (error) {
        console.error('❌ Error adding food:', error);
        showNotification('Error: ' + error.message, 'error');
    }
}

// Open Edit Modal
window.openEditModal = function(foodId) {
    const food = allFoods.find(f => f.id === foodId);
    if (!food) return;
    
    document.getElementById('editFoodId').value = foodId;
    document.getElementById('editFoodName').value = food.name;
    document.getElementById('editCategory').value = food.category || '';
    document.getElementById('editExpiryDate').value = formatDateInput(food.expiryDate.toDate());
    document.getElementById('editQuantity').value = food.quantity || '';
    document.getElementById('editLocation').value = food.location;
    document.getElementById('editNotes').value = food.notes || '';
    
    editModal.classList.add('show');
};

// Handle Edit Food
async function handleEditFood(e) {
    e.preventDefault();
    
    const foodId = document.getElementById('editFoodId').value;
    const updatedData = {
        name: document.getElementById('editFoodName').value,
        category: document.getElementById('editCategory').value,
        expiryDate: firebase.firestore.Timestamp.fromDate(
            new Date(document.getElementById('editExpiryDate').value)
        ),
        quantity: document.getElementById('editQuantity').value,
        location: document.getElementById('editLocation').value,
        notes: document.getElementById('editNotes').value,
        updatedAt: firebase.firestore.Timestamp.now()
    };
    
    try {
        await db.collection('foods')
            .doc(USER_ID)
            .collection('items')
            .doc(foodId)
            .update(updatedData);
        
        showNotification('✅ Food item updated successfully!', 'success');
        editModal.classList.remove('show');
    } catch (error) {
        console.error('❌ Error updating food:', error);
        showNotification('Error: ' + error.message, 'error');
    }
}

// Delete Food
window.deleteFood = async function(foodId, foodName) {
    if (!confirm(`🗑️ Are you sure you want to delete "${foodName}"?`)) return;
    
    try {
        await db.collection('foods')
            .doc(USER_ID)
            .collection('items')
            .doc(foodId)
            .delete();
        
        showNotification('✅ Food item deleted successfully!', 'success');
    } catch (error) {
        console.error('❌ Error deleting food:', error);
        showNotification('Error: ' + error.message, 'error');
    }
};

// Check Notifications
function checkNotifications() {
    let expiringSoon = [];
    let expired = [];
    
    allFoods.forEach(food => {
        const daysLeft = calculateDaysLeft(food.expiryDate.toDate());
        
        if (daysLeft < 0) {
            expired.push(food);
        } else if (daysLeft <= 3) {
            expiringSoon.push(food);
        }
    });
    
    let messages = [];
    
    if (expired.length > 0) {
        messages.push(`❌ ${expired.length} item(s) have expired!`);
    }
    
    if (expiringSoon.length > 0) {
        messages.push(`⚠️ ${expiringSoon.length} item(s) expiring soon!`);
    }
    
    if (messages.length === 0) {
        showNotification('✅ All items are fresh! No expiring items.', 'success');
    } else {
        showNotification(messages.join(' | '), 'warning');
    }
    
    // Request browser notification permission
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
    
    // Send browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
        if (messages.length > 0) {
            new Notification('🍎 Food Reminder Alert', {
                body: messages.join('\n'),
                icon: '🍎'
            });
        }
    }
}

// Helper Functions
function calculateDaysLeft(expiryDate) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    expiry.setHours(0, 0, 0, 0);
    return Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
}

function getStatus(daysLeft) {
    if (daysLeft < 0) {
        return { class: 'expired', color: '#f44336', text: 'Expired', icon: '❌' };
    } else if (daysLeft === 0) {
        return { class: 'warning', color: '#ff9800', text: 'Expires Today', icon: '⚠️' };
    } else if (daysLeft <= 3) {
        return { class: 'warning', color: '#ff9800', text: 'Expiring Soon', icon: '⚠️' };
    } else if (daysLeft <= 7) {
        return { class: 'fresh', color: '#ffc107', text: 'Use Soon', icon: '⏰' };
    }
    return { class: 'fresh', color: '#4caf50', text: 'Fresh', icon: '✅' };
}

function getDaysText(daysLeft) {
    if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)} day(s) ago`;
    if (daysLeft === 0) return 'Expires today!';
    return `${daysLeft} day(s) remaining`;
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function formatDateInput(date) {
    return new Date(date).toISOString().split('T')[0];
}

function escapeHtml(text) {
    if (!text) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return String(text).replace(/[&<>"']/g, m => map[m]);
}

function showNotification(message, type = 'success') {
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    setTimeout(() => notification.classList.remove('show'), 5000);
}

function showLoading() {
    foodList.innerHTML = '<div class="loading">🔄 Loading food items...</div>';
}

function hideLoading() {
    const loading = foodList.querySelector('.loading');
    if (loading) loading.remove();
}
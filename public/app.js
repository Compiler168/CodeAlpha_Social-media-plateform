// ===== STATE MANAGEMENT =====
const API_URL = '/api';
let currentUser = null;
let authToken = localStorage.getItem('token');
let currentPage = 'feed';
let postImageBase64 = '';
let profilePicBase64 = '';
let searchTimeout = null;

// ===== DEFAULT AVATAR =====
const DEFAULT_AVATAR = 'data:image/svg+xml;base64,' + btoa(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6c5ce7"/>
      <stop offset="100%" style="stop-color:#a29bfe"/>
    </linearGradient>
  </defs>
  <rect width="100" height="100" fill="url(#g)"/>
  <text x="50" y="55" text-anchor="middle" dy=".1em" fill="white" font-size="40" font-family="Inter,sans-serif" font-weight="700">?</text>
</svg>`);

function getAvatar(user) {
  if (!user) return DEFAULT_AVATAR;
  if (user.profilePicture) return user.profilePicture;
  const initial = (user.fullName || user.username || '?')[0].toUpperCase();
  return 'data:image/svg+xml;base64,' + btoa(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6c5ce7"/>
      <stop offset="100%" style="stop-color:#a29bfe"/>
    </linearGradient>
  </defs>
  <rect width="100" height="100" fill="url(#g)"/>
  <text x="50" y="55" text-anchor="middle" dy=".1em" fill="white" font-size="40" font-family="Inter,sans-serif" font-weight="700">${initial}</text>
</svg>`);
}

// ===== API HELPER =====
async function apiRequest(endpoint, method = 'GET', body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(`${API_URL}${endpoint}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }

  return data;
}

// ===== TOAST NOTIFICATIONS =====
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icon = type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle';
  toast.innerHTML = `<i class="fas fa-${icon}"></i> ${message}`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ===== TIME FORMATTING =====
function timeAgo(date) {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: new Date(date).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
  });
}

// ===== AUTH FUNCTIONS =====
function showLogin() {
  document.getElementById('loginForm').style.display = 'block';
  document.getElementById('registerForm').style.display = 'none';
}

function showRegister() {
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'block';
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.innerHTML = '<span>Signing in...</span> <i class="fas fa-spinner fa-spin"></i>';

  try {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const data = await apiRequest('/auth/login', 'POST', { email, password });

    authToken = data.token;
    localStorage.setItem('token', authToken);
    currentUser = data.user;

    showToast('Welcome back! 🎉', 'success');
    showApp();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Sign In</span> <i class="fas fa-arrow-right"></i>';
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('registerBtn');
  btn.disabled = true;
  btn.innerHTML = '<span>Creating Account...</span> <i class="fas fa-spinner fa-spin"></i>';

  try {
    const fullName = document.getElementById('regFullName').value;
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    const data = await apiRequest('/auth/register', 'POST', { fullName, username, email, password });

    authToken = data.token;
    localStorage.setItem('token', authToken);
    currentUser = data.user;

    showToast('Account created! Welcome to ConnectHub! 🚀', 'success');
    showApp();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Create Account</span> <i class="fas fa-rocket"></i>';
  }
}

function logout() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('token');
  showAuthPage();
  showToast('Logged out successfully', 'info');
}

// ===== PAGE NAVIGATION =====
function showAuthPage() {
  document.getElementById('authPage').style.display = 'flex';
  document.getElementById('appMain').style.display = 'none';
  document.getElementById('navbar').style.display = 'none';
}

async function showApp() {
  document.getElementById('authPage').style.display = 'none';
  document.getElementById('appMain').style.display = 'block';
  document.getElementById('navbar').style.display = 'block';

  if (!currentUser) {
    try {
      currentUser = await apiRequest('/users/me');
    } catch (error) {
      logout();
      return;
    }
  }

  updateNavbar();
  updateSidebar();
  navigateTo('feed');
}

function updateNavbar() {
  document.getElementById('navProfilePic').src = getAvatar(currentUser);
  document.getElementById('navUsername').textContent = currentUser.fullName;
}

function updateSidebar() {
  document.getElementById('sidebarProfilePic').src = getAvatar(currentUser);
  document.getElementById('sidebarFullName').textContent = currentUser.fullName;
  document.getElementById('sidebarUsername').textContent = `@${currentUser.username}`;
  document.getElementById('sidebarFollowers').textContent = currentUser.followers?.length || 0;
  document.getElementById('sidebarFollowing').textContent = currentUser.following?.length || 0;
  document.getElementById('createPostAvatar').src = getAvatar(currentUser);
}

async function navigateTo(page, data = null) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.style.display = 'none');

  // Update sidebar nav active state
  document.querySelectorAll('.sidebar-link').forEach(link => link.classList.remove('active'));

  currentPage = page;

  switch (page) {
    case 'feed':
      document.getElementById('feedPage').style.display = 'block';
      document.querySelectorAll('.sidebar-link')[0]?.classList.add('active');
      await loadFeed();
      break;

    case 'myProfile':
      document.getElementById('profilePage').style.display = 'block';
      document.querySelectorAll('.sidebar-link')[1]?.classList.add('active');
      await loadProfile(currentUser.username);
      break;

    case 'profile':
      document.getElementById('profilePage').style.display = 'block';
      if (data) await loadProfile(data);
      break;

    case 'editProfile':
      document.getElementById('editProfilePage').style.display = 'block';
      document.querySelectorAll('.sidebar-link')[3]?.classList.add('active');
      loadEditProfile();
      break;

    case 'explore':
      document.getElementById('explorePage').style.display = 'block';
      document.querySelectorAll('.sidebar-link')[2]?.classList.add('active');
      await loadExplore();
      break;
  }
}

// ===== FEED =====
async function loadFeed() {
  const container = document.getElementById('postsContainer');
  const loading = document.getElementById('feedLoading');
  const empty = document.getElementById('emptyFeed');

  container.innerHTML = '';
  loading.style.display = 'flex';
  empty.style.display = 'none';

  try {
    const data = await apiRequest('/posts');

    loading.style.display = 'none';

    if (data.posts.length === 0) {
      empty.style.display = 'block';
      return;
    }

    // Update sidebar post count
    const userPosts = data.posts.filter(p => p.author._id === currentUser._id);
    document.getElementById('sidebarPosts').textContent = userPosts.length;

    data.posts.forEach(post => {
      container.appendChild(createPostCard(post));
    });

    // Load suggested users
    loadSuggestedUsers();
  } catch (error) {
    loading.style.display = 'none';
    showToast(error.message, 'error');
  }
}

function createPostCard(post) {
  const div = document.createElement('div');
  div.className = 'post-card';
  div.id = `post-${post._id}`;

  const isLiked = post.likes?.includes(currentUser._id);
  const isOwner = post.author._id === currentUser._id;

  div.innerHTML = `
    <div class="post-header">
      <div class="post-author" onclick="navigateTo('profile', '${post.author.username}')">
        <img src="${getAvatar(post.author)}" alt="${post.author.fullName}">
        <div class="post-author-info">
          <div class="name">${post.author.fullName}</div>
          <div class="time">@${post.author.username} · ${timeAgo(post.createdAt)}</div>
        </div>
      </div>
      ${isOwner ? `<button class="post-menu" onclick="deletePost('${post._id}')" title="Delete post"><i class="fas fa-trash-alt"></i></button>` : ''}
    </div>
    <div class="post-content">${escapeHtml(post.content)}</div>
    ${post.image ? `<img src="${post.image}" alt="Post image" class="post-image">` : ''}
    <div class="post-actions-bar">
      <button class="post-action-btn ${isLiked ? 'liked' : ''}" onclick="toggleLike('${post._id}')" id="like-btn-${post._id}">
        <i class="fas fa-heart"></i>
        <span id="like-count-${post._id}">${post.likes?.length || 0}</span>
      </button>
      <button class="post-action-btn" onclick="toggleComments('${post._id}')">
        <i class="fas fa-comment"></i>
        <span>${post.comments?.length || 0}</span>
      </button>
      <button class="post-action-btn" onclick="sharePost('${post._id}')">
        <i class="fas fa-share"></i>
        <span>Share</span>
      </button>
    </div>
    <div class="post-comments" id="comments-${post._id}" style="display: none;">
      <div class="comments-list" id="comments-list-${post._id}">
        ${(post.comments || []).map(comment => createCommentHTML(comment)).join('')}
      </div>
      <div class="comment-input-row">
        <img src="${getAvatar(currentUser)}" alt="You">
        <input type="text" placeholder="Write a comment..." id="comment-input-${post._id}" onkeypress="if(event.key==='Enter') addComment('${post._id}')">
        <button class="comment-send-btn" onclick="addComment('${post._id}')">
          <i class="fas fa-paper-plane"></i>
        </button>
      </div>
    </div>
  `;

  return div;
}

function createCommentHTML(comment) {
  return `
    <div class="comment-item">
      <img src="${getAvatar(comment.author)}" alt="${comment.author?.fullName || 'User'}">
      <div class="comment-body">
        <div class="comment-author">${comment.author?.fullName || 'User'}</div>
        <div class="comment-text">${escapeHtml(comment.content)}</div>
        <div class="comment-time">${timeAgo(comment.createdAt)}</div>
      </div>
    </div>
  `;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ===== POST ACTIONS =====
function openPostModal() {
  document.getElementById('postModal').style.display = 'flex';
  document.getElementById('postContent').value = '';
  document.getElementById('postImagePreview').style.display = 'none';
  postImageBase64 = '';
  document.getElementById('modalAvatar').src = getAvatar(currentUser);
  document.getElementById('modalUsername').textContent = currentUser.fullName;
  document.getElementById('postContent').focus();
}

function closePostModal() {
  document.getElementById('postModal').style.display = 'none';
}

function previewPostImage(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size must be less than 5MB', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    postImageBase64 = e.target.result;
    document.getElementById('postPreviewImg').src = postImageBase64;
    document.getElementById('postImagePreview').style.display = 'block';
  };
  reader.readAsDataURL(file);
}

function removePostImage() {
  postImageBase64 = '';
  document.getElementById('postImagePreview').style.display = 'none';
  document.getElementById('postImageInput').value = '';
}

async function handleCreatePost() {
  const content = document.getElementById('postContent').value.trim();
  if (!content) {
    showToast('Please write something...', 'error');
    return;
  }

  const btn = document.getElementById('publishBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publishing...';

  try {
    await apiRequest('/posts', 'POST', {
      content,
      image: postImageBase64
    });

    closePostModal();
    showToast('Post published! ✨', 'success');
    await loadFeed();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-paper-plane"></i> Publish';
  }
}

async function deletePost(postId) {
  if (!confirm('Are you sure you want to delete this post?')) return;

  try {
    await apiRequest(`/posts/${postId}`, 'DELETE');
    document.getElementById(`post-${postId}`)?.remove();
    showToast('Post deleted', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function toggleLike(postId) {
  try {
    const data = await apiRequest(`/posts/${postId}/like`, 'POST');
    const btn = document.getElementById(`like-btn-${postId}`);
    const countEl = document.getElementById(`like-count-${postId}`);

    if (data.isLiked) {
      btn.classList.add('liked');
    } else {
      btn.classList.remove('liked');
    }
    countEl.textContent = data.likesCount;
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function toggleComments(postId) {
  const section = document.getElementById(`comments-${postId}`);
  if (section.style.display === 'none') {
    section.style.display = 'block';
    document.getElementById(`comment-input-${postId}`).focus();
  } else {
    section.style.display = 'none';
  }
}

async function addComment(postId) {
  const input = document.getElementById(`comment-input-${postId}`);
  const content = input.value.trim();
  if (!content) return;

  try {
    const comment = await apiRequest(`/comments/${postId}`, 'POST', { content });
    const commentsList = document.getElementById(`comments-list-${postId}`);
    commentsList.insertAdjacentHTML('afterbegin', createCommentHTML(comment));
    input.value = '';
    showToast('Comment added!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function sharePost(postId) {
  const url = `${window.location.origin}/#post/${postId}`;
  navigator.clipboard?.writeText(url).then(() => {
    showToast('Link copied to clipboard! 📋', 'success');
  }).catch(() => {
    showToast('Could not copy link', 'error');
  });
}

// ===== PROFILE =====
async function loadProfile(username) {
  try {
    const data = await apiRequest(`/users/${username}`);
    const user = data.user;
    const posts = data.posts;

    document.getElementById('profileAvatar').src = getAvatar(user);
    document.getElementById('profileFullName').textContent = user.fullName;
    document.getElementById('profileUsername').textContent = `@${user.username}`;
    document.getElementById('profileBio').textContent = user.bio || 'No bio yet.';
    document.getElementById('profilePostCount').textContent = posts.length;
    document.getElementById('profileFollowersCount').textContent = user.followers?.length || 0;
    document.getElementById('profileFollowingCount').textContent = user.following?.length || 0;

    // Profile actions
    const actionsDiv = document.getElementById('profileActions');
    if (user._id === currentUser._id) {
      actionsDiv.innerHTML = `
        <button class="btn-outline" onclick="navigateTo('editProfile')">
          <i class="fas fa-edit"></i> Edit Profile
        </button>
      `;
    } else {
      const isFollowing = currentUser.following?.some(f => f._id === user._id || f === user._id);
      actionsDiv.innerHTML = `
        <button class="${isFollowing ? 'btn-outline' : 'btn-primary'}" onclick="toggleFollow('${user._id}', '${user.username}')">
          <i class="fas fa-${isFollowing ? 'user-check' : 'user-plus'}"></i>
          ${isFollowing ? 'Following' : 'Follow'}
        </button>
      `;
    }

    // Profile posts
    const postsContainer = document.getElementById('profilePosts');
    const emptyProfile = document.getElementById('emptyProfile');
    postsContainer.innerHTML = '';

    if (posts.length === 0) {
      emptyProfile.style.display = 'block';
    } else {
      emptyProfile.style.display = 'none';
      posts.forEach(post => {
        postsContainer.appendChild(createPostCard(post));
      });
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function toggleFollow(userId, username) {
  try {
    const data = await apiRequest(`/users/${userId}/follow`, 'POST');
    showToast(data.message, 'success');

    // Refresh current user data
    currentUser = await apiRequest('/users/me');
    updateSidebar();

    // Reload profile
    if (username) await loadProfile(username);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ===== EDIT PROFILE =====
function loadEditProfile() {
  document.getElementById('editProfilePic').src = getAvatar(currentUser);
  document.getElementById('editFullName').value = currentUser.fullName;
  document.getElementById('editBio').value = currentUser.bio || '';
  document.getElementById('bioCharCount').textContent = (currentUser.bio || '').length;

  // Bio character counter
  document.getElementById('editBio').addEventListener('input', function () {
    document.getElementById('bioCharCount').textContent = this.value.length;
  });
}

function previewProfilePic(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    showToast('Image size must be less than 5MB', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    profilePicBase64 = e.target.result;
    document.getElementById('editProfilePic').src = profilePicBase64;
  };
  reader.readAsDataURL(file);
}

async function handleUpdateProfile(e) {
  e.preventDefault();

  try {
    const fullName = document.getElementById('editFullName').value;
    const bio = document.getElementById('editBio').value;

    const updates = { fullName, bio };
    if (profilePicBase64) updates.profilePicture = profilePicBase64;

    currentUser = await apiRequest('/users/me', 'PUT', updates);
    profilePicBase64 = '';

    updateNavbar();
    updateSidebar();
    showToast('Profile updated! ✨', 'success');
    navigateTo('myProfile');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ===== EXPLORE =====
async function loadExplore() {
  try {
    const users = await apiRequest('/users/search/a');
    renderExploreUsers(users);
  } catch (error) {
    // If search fails, show empty
    document.getElementById('exploreResults').innerHTML = '';
  }
}

async function handleExploreSearch(query) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(async () => {
    if (query.length < 1) {
      loadExplore();
      return;
    }
    try {
      const users = await apiRequest(`/users/search/${query}`);
      renderExploreUsers(users);
    } catch (error) {
      document.getElementById('exploreResults').innerHTML = '';
    }
  }, 300);
}

function renderExploreUsers(users) {
  const container = document.getElementById('exploreResults');
  container.innerHTML = '';

  if (users.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <i class="fas fa-search"></i>
        <h3>No users found</h3>
        <p>Try a different search term</p>
      </div>
    `;
    return;
  }

  users.forEach(user => {
    if (user._id === currentUser._id) return;

    const isFollowing = currentUser.following?.some(f =>
      (typeof f === 'object' ? f._id : f) === user._id
    );

    const card = document.createElement('div');
    card.className = 'explore-user-card';
    card.innerHTML = `
      <img src="${getAvatar(user)}" alt="${user.fullName}">
      <div class="name">${user.fullName}</div>
      <div class="username">@${user.username}</div>
      <div class="bio">${user.bio || 'No bio yet'}</div>
      <button class="${isFollowing ? 'btn-outline btn-sm' : 'btn-primary btn-sm'}" onclick="event.stopPropagation(); toggleFollow('${user._id}', null).then(() => handleExploreSearch(document.getElementById('exploreSearch').value || 'a'))">
        <i class="fas fa-${isFollowing ? 'user-check' : 'user-plus'}"></i>
        ${isFollowing ? 'Following' : 'Follow'}
      </button>
    `;
    card.addEventListener('click', () => navigateTo('profile', user.username));
    container.appendChild(card);
  });
}

// ===== SEARCH =====
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');

  if (searchInput) {
    searchInput.addEventListener('input', async (e) => {
      const query = e.target.value.trim();
      if (query.length < 2) {
        searchResults.classList.remove('active');
        return;
      }

      try {
        const users = await apiRequest(`/users/search/${query}`);
        searchResults.innerHTML = '';

        if (users.length === 0) {
          searchResults.innerHTML = '<div class="search-result-item"><span>No users found</span></div>';
        } else {
          users.forEach(user => {
            const item = document.createElement('div');
            item.className = 'search-result-item';
            item.innerHTML = `
              <img src="${getAvatar(user)}" alt="${user.fullName}">
              <div>
                <div class="search-name">${user.fullName}</div>
                <div class="search-username">@${user.username}</div>
              </div>
            `;
            item.addEventListener('click', () => {
              navigateTo('profile', user.username);
              searchResults.classList.remove('active');
              searchInput.value = '';
            });
            searchResults.appendChild(item);
          });
        }

        searchResults.classList.add('active');
      } catch (error) {
        searchResults.classList.remove('active');
      }
    });

    // Close search results on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-search')) {
        searchResults.classList.remove('active');
      }
    });
  }
});

// ===== SUGGESTED USERS =====
async function loadSuggestedUsers() {
  try {
    const users = await apiRequest('/users/search/a');
    const container = document.getElementById('suggestedUsers');
    container.innerHTML = '';

    const suggested = users.filter(u => u._id !== currentUser._id).slice(0, 5);

    if (suggested.length === 0) {
      container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No suggestions yet</p>';
      return;
    }

    suggested.forEach(user => {
      const isFollowing = currentUser.following?.some(f =>
        (typeof f === 'object' ? f._id : f) === user._id
      );

      const item = document.createElement('div');
      item.className = 'suggested-user';
      item.innerHTML = `
        <img src="${getAvatar(user)}" alt="${user.fullName}" style="cursor: pointer;" onclick="navigateTo('profile', '${user.username}')">
        <div class="suggested-user-info" style="cursor: pointer;" onclick="navigateTo('profile', '${user.username}')">
          <div class="name">${user.fullName}</div>
          <div class="username">@${user.username}</div>
        </div>
        <button class="follow-btn-sm ${isFollowing ? 'following' : ''}" onclick="toggleFollow('${user._id}', null).then(() => loadSuggestedUsers())">
          ${isFollowing ? 'Following' : 'Follow'}
        </button>
      `;
      container.appendChild(item);
    });
  } catch (error) {
    // Silently fail
  }
}

// ===== PROFILE DROPDOWN =====
function toggleProfileMenu() {
  const dropdown = document.getElementById('profileDropdown');
  dropdown.classList.toggle('active');
}

// Close dropdown on outside click
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-profile-menu')) {
    document.getElementById('profileDropdown')?.classList.remove('active');
  }
});

// Close modal on outside click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    closePostModal();
  }
});

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closePostModal();
    document.getElementById('profileDropdown')?.classList.remove('active');
  }
});

// ===== INITIALIZATION =====
async function init() {
  if (authToken) {
    try {
      currentUser = await apiRequest('/users/me');
      showApp();
    } catch (error) {
      localStorage.removeItem('token');
      authToken = null;
      showAuthPage();
    }
  } else {
    showAuthPage();
  }
}

// Start the app
init();

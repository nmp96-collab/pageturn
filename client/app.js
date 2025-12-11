const dashboard = document.querySelector('.dashboard');
const authDialog = document.getElementById('auth-dialog');
const bookDialog = document.getElementById('book-dialog');
const authForm = document.getElementById('auth-form');
const bookForm = document.getElementById('book-form');
const progressForm = document.getElementById('progress-form');
const booksList = document.getElementById('books-list');
const finishedBooksList = document.getElementById('finished-books-list');
const bookSelect = document.getElementById('book-select');
const weeklyRate = document.getElementById('weekly-rate');
const profileName = document.getElementById('profile-name');
const profileGenre = document.getElementById('profile-genre');
const profileEmail = document.getElementById('profile-email');
const switchLoginLink = document.getElementById('switch-login');
const usernameInput = authForm.querySelector('input[name="username"]');
const genreInput = authForm.querySelector('input[name="favoriteGenre"]');

let authMode = 'signup'; // 'signup' or 'login'

async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let message = 'Request failed';
    try {
      const payload = await res.json();
      message = payload.error || message;
    } catch (err) {
      message = `${message} (status ${res.status})`;
    }
    throw new Error(message);
  }
  return res.json();
}

function setAuthMode(mode) {
  authMode = mode;
  const title = authForm.querySelector('h3');
  const usernameRow = authForm.querySelector('label:nth-of-type(1)');
  const emailRow = authForm.querySelector('label:nth-of-type(2)');
  const passwordRow = authForm.querySelector('label:nth-of-type(3)');
  const genreRow = authForm.querySelector('label:nth-of-type(4)');
  const submitBtn = authForm.querySelector('button[type="submit"]');
  const toggleText = authForm.querySelector('.muted');

  if (mode === 'login') {
    title.textContent = 'Log In';
    usernameRow.style.display = 'none';
    genreRow.style.display = 'none';
    usernameInput.required = false;
    genreInput.required = false;
    submitBtn.textContent = 'Log In';
    toggleText.innerHTML = 'Need an account? <a href="#" id="switch-login">Sign up</a>';
  } else {
    title.textContent = 'Create Account';
    usernameRow.style.display = '';
    genreRow.style.display = '';
    usernameInput.required = true;
    genreInput.required = false; // optional
    submitBtn.textContent = 'Sign Up';
    toggleText.innerHTML = 'Already have an account? <a href="#" id="switch-login">Login</a>';
  }
}

function renderBooks(books, { targetList, includeInSelect }) {
  targetList.innerHTML = '';
  if (includeInSelect) {
    bookSelect.innerHTML = '';
  }

  books.forEach((book) => {
    const percent = book.percentcomplete ?? book.percentComplete ?? 0;
    const rating = book.rating ?? null;
    const isFinished = book.status === 'finished';

    const card = document.createElement('article');
    card.className = 'book-card';
    card.innerHTML = `
      <header>
        <h4>${book.title}</h4>
        <p class="muted">${book.current_page}/${book.total_pages} pages</p>
      </header>
      <div class="progress-bar">
        <span style="width:${percent}%"></span>
      </div>
      <p class="muted">${percent}% complete • Rate ${book.readingRate || 0} pages/day</p>
      <p class="muted">Rating: ${
        rating ? '★'.repeat(rating) + ` (${rating}/5)` : 'Not rated yet'
      }</p>
      <div class="cta-group">
        ${
          !isFinished
            ? '<button class="btn small secondary" data-finish="' + book.id + '">Finish</button>'
            : ''
        }
        ${isFinished ? '<button class="btn small" data-review="' + book.id + '">Rate ★</button>' : ''}
      </div>
    `;
    targetList.appendChild(card);

    if (includeInSelect) {
      const option = document.createElement('option');
      option.value = book.id;
      option.textContent = book.title;
      bookSelect.appendChild(option);
    }
  });
}

async function loadProfile() {
  try {
    const { user, currentBooks, finishedBooks } = await api('/profile');
    profileName.textContent = user.username;
    profileGenre.textContent = user.favorite_genre || 'Genre explorer';
    profileEmail.textContent = user.email;

    renderBooks(currentBooks, { targetList: booksList, includeInSelect: true });
    renderBooks(finishedBooks, { targetList: finishedBooksList, includeInSelect: false });

    dashboard.hidden = false;
  } catch (err) {
    console.warn(err);
  }
}

document.getElementById('open-auth').addEventListener('click', () => {
  setAuthMode('signup');
  authDialog.showModal();
});
document.getElementById('add-book-btn').addEventListener('click', () => bookDialog.showModal());

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(authForm);
  const payload = Object.fromEntries(form);
  try {
    if (authMode === 'login') {
      await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: payload.email, password: payload.password }),
      });
    } else {
      await api('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    }
    authDialog.close();
    await loadProfile();
  } catch (err) {
    alert(err.message);
  }
});

// Handle switching between signup and login inside the dialog (event delegation).
authForm.addEventListener('click', (e) => {
  if (e.target.id === 'switch-login') {
    e.preventDefault();
    setAuthMode(authMode === 'signup' ? 'login' : 'signup');
  }
});

bookForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(bookForm).entries());
  payload.totalPages = Number(payload.totalPages);
  payload.startPage = Number(payload.startPage || 1);
  try {
    await api('/books', { method: 'POST', body: JSON.stringify(payload) });
    bookDialog.close();
    bookForm.reset();
    await loadProfile();
  } catch (err) {
    alert(err.message);
  }
});

progressForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const page = Number(document.getElementById('progress-page').value);
  const bookId = bookSelect.value;
  try {
    const { stats } = await api(`/books/${bookId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ page }),
    });
    weeklyRate.textContent = stats.rate;
    await loadProfile();
  } catch (err) {
    alert(err.message);
  }
});

async function handleBookClick(e) {
  if (e.target.matches('[data-finish]')) {
    const bookId = e.target.getAttribute('data-finish');
    await api(`/books/${bookId}/finish`, { method: 'POST' });
    await loadProfile();
    return;
  }

  if (e.target.matches('[data-review]')) {
    const bookId = e.target.getAttribute('data-review');
    const input = prompt('Rate this book 1–5 stars:');
    if (!input) return;
    const rating = Number(input);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      alert('Please enter a whole number between 1 and 5.');
      return;
    }
    try {
      await api(`/books/${bookId}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      await loadProfile();
    } catch (err) {
      alert(err.message);
    }
  }
}

booksList.addEventListener('click', handleBookClick);
finishedBooksList.addEventListener('click', handleBookClick);

document.getElementById('logout-btn').addEventListener('click', async () => {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch (err) {
    console.warn(err);
  } finally {
    dashboard.hidden = true;
    // Reload to clear any in-memory state and show the hero section.
    window.location.reload();
  }
});

// Demo fill
const demoButton = document.getElementById('demo-login');
if (demoButton) {
  demoButton.addEventListener('click', () => {
    weeklyRate.textContent = 47;
  });
}


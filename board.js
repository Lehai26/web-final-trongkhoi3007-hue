/* 페이지: 보드(index.html)   만든 사람: 이름(GitHub 아이디)
   맡은 기능: 필수 1 실시간 목록, 2 요청을 바꾸는 검색, 3 정렬 2가지, 5 찜과 찜 모두 지우기
   수업 밖 문법: 없음(있으면 그 줄 위에 // 출처: 주석)
   생성형 AI 사용 기록: 없음 / 있으면 README.md의 생성형 AI 사용 내역에 */

let currentMovies = [];
let activeView = "all";
let activeQuery = "";
let latestRequest = 0;

// board.js : 현재 상영작 또는 검색 결과를 불러옵니다.
async function loadMovies(query) {
  const board = document.getElementById("board");
  const requestId = ++latestRequest;
  activeQuery = query;
  currentMovies = [];
  board.innerHTML = "";
  updateCounts([]);
  setState(board, "loading", "영화 목록을 불러오는 중입니다.");
  try {
    let path = "movie/now_playing";
    let params = { region: "KR" };
    if (query !== "") {
      path = "search/movie";
      params = { query: query, region: "KR" };
    }
    const data = await fetchJSON(tmdbUrl(path, params));
    if (requestId !== latestRequest) {
      return;
    }
    currentMovies = (data.results || []).map(toMovie);
    setState(board, "done", "");
    renderCards(currentMovies);
  } catch (err) {
    if (requestId === latestRequest) {
      currentMovies = [];
      setState(board, "error", "목록을 불러오지 못했습니다(" + err.message + ")");
      updateCounts([]);
    }
  }
}

function getLikedIds() {
  return loadLiked().map(Number).filter(Number.isFinite);
}

function updateCounts(visibleMovies) {
  document.getElementById("count").textContent = String(visibleMovies.length);
  const likedIds = getLikedIds();
  document.getElementById("likeCount").textContent = String(likedIds.length);
  document.getElementById("clearLiked").disabled = likedIds.length === 0;
}

function sortMovies(list) {
  const sorted = list.slice();
  const sortBy = document.getElementById("sort").value;
  if (sortBy === "rating") {
    sorted.sort((a, b) => b.rating - a.rating || b.date.localeCompare(a.date));
  } else if (sortBy === "date") {
    sorted.sort((a, b) => b.date.localeCompare(a.date) || b.rating - a.rating);
  } else {
    sorted.sort((a, b) => a.title.localeCompare(b.title, "ko-KR"));
  }
  return sorted;
}

// renderCards : 현재 영화 목록, 보기, 정렬 상태 ⇒ 보드 카드를 그림
function renderCards(list) {
  const board = document.getElementById("board");
  const likedIds = new Set(getLikedIds());
  let visible = list;
  if (activeView === "favorites") {
    visible = list.filter(movie => likedIds.has(Number(movie.id)));
  }
  visible = sortMovies(visible);
  updateCounts(visible);

  if (visible.length === 0) {
    board.innerHTML = "";
    if (activeView === "favorites") {
      setState(board, "empty", "현재 목록에 찜한 영화가 없습니다.");
    } else if (activeQuery !== "") {
      setState(board, "empty", "검색 결과가 없습니다. 다른 제목으로 검색해 보세요.");
    } else {
      setState(board, "empty", "현재 상영 중인 영화가 없습니다.");
    }
    return;
  }

  setState(board, "done", "");
  let html = "";
  for (const m of visible) {
    const title = String(m.title || "제목 정보 없음");
    let poster = `<div class="poster-fallback">${escapeHTML(title[0] || "영화")}</div>`;
    if (m.poster !== null) {
      poster = `<img class="poster" src="${escapeHTML(posterUrl(m.poster, "w342"))}" alt="${escapeHTML(title)} 포스터" loading="lazy">`;
    }
    let rating = "평점 없음";
    if (m.rating > 0) {
      rating = m.rating.toFixed(1);
    }
    const isLiked = likedIds.has(Number(m.id));
    html += `
      <article class="card">
        <a class="card-link" href="detail.html?id=${encodeURIComponent(m.id)}" aria-label="${escapeHTML(title)} 상세 정보">
          <div class="poster-wrap">
            ${poster}
            <span class="badge">${escapeHTML(rating)}</span>
          </div>
          <div class="card-info">
            <h2>${escapeHTML(title)}</h2>
            <p class="year">${m.year || "개봉일 미정"}</p>
          </div>
        </a>
        <button class="like-button${isLiked ? " is-liked" : ""}" type="button" data-like-id="${Number(m.id)}" aria-pressed="${isLiked}" aria-label="${isLiked ? "찜 해제" : "찜하기"}: ${escapeHTML(title)}">
          <span aria-hidden="true">${isLiked ? "♥" : "♡"}</span>
        </button>
      </article>`;
  }
  board.innerHTML = html;
}

document.getElementById("search-form").addEventListener("submit", function (event) {
  event.preventDefault();
  loadMovies(document.getElementById("q").value.trim());
});

document.getElementById("sort").addEventListener("change", function () {
  renderCards(currentMovies);
});

document.getElementById("view").addEventListener("change", function (event) {
  activeView = event.target.value;
  renderCards(currentMovies);
});

document.getElementById("board").addEventListener("click", function (event) {
  const button = event.target.closest("[data-like-id]");
  if (!button) {
    return;
  }
  const id = Number(button.dataset.likeId);
  const likedIds = new Set(getLikedIds());
  if (likedIds.has(id)) {
    likedIds.delete(id);
  } else {
    likedIds.add(id);
  }
  try {
    saveLiked(Array.from(likedIds));
    renderCards(currentMovies);
  } catch (err) {
    setState(document.getElementById("board"), "error", "찜을 저장하지 못했습니다(" + err.message + ")");
  }
});

document.getElementById("clearLiked").addEventListener("click", function () {
  try {
    saveLiked([]);
    renderCards(currentMovies);
  } catch (err) {
    setState(document.getElementById("board"), "error", "찜 목록을 비우지 못했습니다(" + err.message + ")");
  }
});

loadMovies("");

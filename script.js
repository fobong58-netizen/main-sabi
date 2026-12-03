const { createClient } = supabase;
const db = createClient(
    "https://bxxoxnsrqgtfnzfhjqlv.supabase.co",
    "sb_publishable_83Wn3F18p59ChfH4340LjQ_-MVuRkc6"
);

// ---------- page elements ----------
const findForm = document.getElementById("find");
const tradeSelect = document.getElementById("trade");
const areaSelect = document.getElementById("area");
const skillInput = document.getElementById("skill");
const sortSelect = document.getElementById("sort");
const countText = document.getElementById("count");
const results = document.getElementById("results");
const sortValue = document.getElementById("sortValue");

const TRADES = ["Plumber", "Electrician", "Carpenter", "Painter", "Tiler", "Welder", "Computer technician", "AC technician", "Generator technician", "Mechanic"];
const AREAS = ["Rumuokoro", "Rumuola", "Rumuigbo", "Eliozu", "Diobu", "GRA", "Trans Amadi", "Mile 1", "Mile 3", "Ada George", "Woji", "Choba", "Alakahia", "Aluu", "Rumuosi", "Ozuoba", "Iwofe"];

// fills the second dropdown when "Trade" or "Location" is chosen
function fillSortValue() {
    const mode = sortSelect.value;
    if (mode === "newest") {
        sortValue.classList.add("is-hidden");
        sortValue.innerHTML = "";
        return;
    }
    const items = mode === "trade" ? TRADES : AREAS;
    const first = mode === "trade" ? "All trades" : "All locations";
    sortValue.innerHTML = '<option value="">' + first + "</option>" +
        items.map(function (item) { return "<option>" + escapeText(item) + "</option>"; }).join("");
    sortValue.classList.remove("is-hidden");
}

const avatarColors = ["#2a3d99", "#0b6e44", "#9b3d12", "#6b2f8f", "#14707a", "#a12a4d"];

// phone icon (from phone-solid-full.svg); takes the colour of the button text
const PHONE_ICON = '<svg class="icon-phone" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" aria-hidden="true" focusable="false"><path fill="currentColor" d="M224.2 89C216.3 70.1 195.7 60.1 176.1 65.4L170.6 66.9C106 84.5 50.8 147.1 66.9 223.3C104 398.3 241.7 536 416.7 573.1C493 589.3 555.5 534 573.1 469.4L574.6 463.9C580 444.2 569.9 423.6 551.1 415.8L453.8 375.3C437.3 368.4 418.2 373.2 406.8 387.1L368.2 434.3C297.9 399.4 241.3 341 208.8 269.3L253 233.3C266.9 222 271.6 202.9 264.8 186.3L224.2 89z"/></svg>';

// ---------- storage ----------
// Workers now live in the Supabase "artisans" table, so every visitor sees the same list.
// They are fetched once when the page loads and kept here, so typing in the
// filters does not hit the database on every keystroke.
let allWorkers = [];

async function getWorkers() {
    const { data, error } = await db
        .from("artisans_public")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Could not load artisans:", error.message);
        return null; // null means "failed", [] means "nobody listed yet"
    }

    // Turn database column names into the names the rest of this file uses.
    return data.map(function (row) {
        return {
            id: row.id,
            name: row.name || "",
            trade: row.trade || "",
            area: row.area || "",
            skills: row.skills || [],
            years: row.years || 0,
            about: row.about || "",
            photo: row.photo_url || "",
            verified: row.verified === true
        };
    });
}

// ---------- helpers ----------
function escapeText(text) {
    return String(text)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function getInitials(name) {
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length === 0) return "?";
    const first = parts[0][0] || "";
    const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase();
}

function whatsappNumber(phone) {
    // 08012345678 or +2348012345678 -> 2348012345678
    const digits = phone.replace(/\D/g, "");
    return digits.startsWith("234") ? digits : "234" + digits.replace(/^0/, "");
}

function whatsappText(worker) {
    // "AC technician" keeps its capitals, other trades are lowercased: "a plumber", "an electrician"
    const trade = /^AC\b/.test(worker.trade) ? worker.trade : worker.trade.toLowerCase();
    const article = /^[aeiou]/i.test(worker.trade) ? "an" : "a";
    const text = "Hello, I got your number from sabi. I need " + article + " " + trade + ".";
    return text;
}

// ---------- profile photo (tap to enlarge) ----------
function photoButton(url, name) {
    const safe = url.replace(/"/g, "%22");
    const safeName = escapeText(name).replace(/"/g, "&quot;");
    return '<button type="button" class="zoom-photo" data-full="' + safe + '" data-name="' + safeName + '" aria-label="View ' + safeName + ' photo larger">' +
        '<img src="' + safe + '" alt="" loading="lazy">' +
    '</button>';
}

// ---------- filter + sort ----------
function filterWorkers() {
    const trade = tradeSelect.selectedIndex === 0 ? "" : tradeSelect.value;
    const area = areaSelect.selectedIndex === 0 ? "" : areaSelect.value;
    const query = skillInput.value.trim().toLowerCase();

    const list = allWorkers.filter(function (worker) {
        if (trade && worker.trade !== trade) return false;
        if (area && worker.area !== area) return false;
        if (query) {
            const text = (worker.name + " " + worker.skills.join(" ")).toLowerCase();
            if (!text.includes(query)) return false;
        }
        const pick = sortValue.value;
        if (pick && sortSelect.value === "trade" && worker.trade !== pick) return false;
        if (pick && sortSelect.value === "location" && worker.area !== pick) return false;
        return true;
    });

    list.sort(function (a, b) { return b.id - a.id; });
    return list;
}

// ---------- build the cards ----------
function buildCard(worker, index) {
    const color = avatarColors[index % avatarColors.length];
    const badge = worker.verified
        ? '<span class="badge ok">Verified</span>'
        : '<span class="badge pending">Verification pending</span>';
    const chips = worker.skills.map(function (skill) {
        return "<li>" + escapeText(skill) + "</li>";
    }).join("");
    const about = worker.about
        ? '<p class="about">' + escapeText(worker.about) + "</p>"
        : "";
    const photoOk = worker.photo.indexOf("https://") === 0;
    const avatarInner = photoOk
        ? photoButton(worker.photo, worker.name)
        : escapeText(getInitials(worker.name));
    const yearsText = worker.years === 1 ? "1 year" : worker.years + " years";

    return '<article class="card">' +
        '<div class="card-head">' +
            '<div class="avatar" style="background-color:' + color + '">' + avatarInner + '</div>' +
            '<div class="card-id">' +
                '<h3>' + escapeText(worker.name) + '</h3>' +
                '<p class="sub">' + escapeText(worker.trade) + ' in ' + escapeText(worker.area) + '</p>' +
            '</div>' +
            badge +
        '</div>' +
        '<p class="muted">' + yearsText + ' of experience</p>' +
        ratingLine(worker.id) +
        '<ul class="chips">' + chips + '</ul>' +
        about +
        '<button type="button" class="view-btn" data-id="' + escapeText(String(worker.id)) + '" data-color="' + color + '">View profile</button>' +
        '<div class="actions">' +
            '<a class="call-btn" data-contact="' + worker.id + '" href="#">' + PHONE_ICON + ' Call</a>' +
            '<a class="wa-btn" data-contact="' + worker.id + '" href="#" data-wa-text="' + escapeText(whatsappText(worker)) + '">WhatsApp </a>' +
        '</div>' +
    '</article>';
}

// ---------- profile popup ----------
const profileModal = document.getElementById("profileModal");
const profileBody = document.getElementById("profileBody");

function openProfile(worker, color) {
    const photoOk = worker.photo.indexOf("https://") === 0;
    const avatar = photoOk
        ? photoButton(worker.photo, worker.name)
        : escapeText(getInitials(worker.name));
    const badge = worker.verified
        ? '<span class="badge ok">Verified</span>'
        : '<span class="badge pending">Verification pending</span>';
    const chips = worker.skills.map(function (skill) {
        return "<li>" + escapeText(skill) + "</li>";
    }).join("");
    const about = worker.about
        ? '<div class="pm-section"><h4>About</h4><p class="pm-about">' + escapeText(worker.about) + "</p></div>"
        : "";
    const yearsText = worker.years === 1 ? "1 year" : worker.years + " years";

    profileBody.innerHTML =
        '<div class="pm-head">' +
            '<div class="pm-avatar" style="background-color:' + color + '">' + avatar + '</div>' +
            '<h3 class="pm-name">' + escapeText(worker.name) + '</h3>' +
            '<p class="sub">' + escapeText(worker.trade) + ' in ' + escapeText(worker.area) + '</p>' +
            ratingLine(worker.id) +
            badge +
            '<p class="muted">' + yearsText + ' of experience</p>' +
        '</div>' +
        '<div class="pm-section"><h4>Skills</h4><ul class="chips">' + chips + '</ul></div>' +
        about +
        '<div class="actions">' +
            '<a class="call-btn" data-contact="' + worker.id + '" href="#">' + PHONE_ICON + ' Call</a>' +
            '<a class="wa-btn" data-contact="' + worker.id + '" href="#" data-wa-text="' + escapeText(whatsappText(worker)) + '">WhatsApp</a>' +
        '</div>';

    renderReviewSection(worker);
    profileModal.showModal();
}

results.addEventListener("click", function (event) {
    const zoom = event.target.closest(".zoom-photo");
    if (zoom) { openPhoto(zoom); return; }
    const button = event.target.closest(".view-btn");
    if (!button) return;
    const worker = allWorkers.find(function (w) { return String(w.id) === button.dataset.id; });
    if (worker) openProfile(worker, button.dataset.color);
});

// close with the X button or by clicking the dark area outside the box
profileModal.addEventListener("click", function (event) {
    const zoom = event.target.closest(".zoom-photo");
    if (zoom) { openPhoto(zoom); return; }
    if (event.target === profileModal || event.target.closest(".pm-close")) {
        profileModal.close();
    }
});

// ---------- big photo viewer ----------
const photoModal = document.getElementById("photoModal");
const photoBig = document.getElementById("photoBig");
const photoCaption = document.getElementById("photoCaption");

function openPhoto(button) {
    photoBig.src = button.dataset.full;
    photoBig.alt = "Photo of " + button.dataset.name;
    photoCaption.textContent = button.dataset.name;
    photoModal.showModal();
}

// close with the X, the dark area, or tapping the photo itself
photoModal.addEventListener("click", function (event) {
    if (event.target.closest(".ph-close") || event.target === photoModal || event.target === photoBig) {
        photoModal.close();
    }
});
photoModal.addEventListener("close", function () { photoBig.removeAttribute("src"); });

// ---------- show the results ----------
function showWorkers() {
    const list = filterWorkers();

    if (allWorkers.length === 0) {
        countText.textContent = "Workers";
        results.innerHTML = '<div class="empty"><h3>No one is listed yet</h3><p>Be the first. Create your profile and customers will find you here.</p><a class="empty-link" href="/listed.html">Get listed free</a></div>';
        return;
    }

    countText.textContent = list.length === 1 ? "1 worker found" : list.length + " workers found";

    if (list.length === 0) {
        results.innerHTML = '<div class="empty"><h3>No workers match yet</h3><p>Try another trade or area, or clear the name or skill.</p></div>';
        return;
    }

    results.innerHTML = list.map(buildCard).join("");
}

// ---------- load from the database, then show ----------
async function loadAndShow() {
    countText.textContent = "Loading workers...";
    results.innerHTML = "";

    const workers = await getWorkers();

    if (workers === null) {
        countText.textContent = "Workers";
        results.innerHTML = '<div class="empty"><h3>Could not load workers</h3><p>Check your internet connection and refresh the page.</p></div>';
        return;
    }

    allWorkers = workers;
    await loadRatings();
    showWorkers();
}

// ---------- events ----------
findForm.addEventListener("submit", function (event) {
    event.preventDefault();
    showWorkers();
    document.querySelector(".profile-space").scrollIntoView({ behavior: "smooth" });
});

tradeSelect.addEventListener("change", showWorkers);
areaSelect.addEventListener("change", showWorkers);
sortSelect.addEventListener("change", function () {
    fillSortValue();
    showWorkers();
});
sortValue.addEventListener("change", showWorkers);
skillInput.addEventListener("input", showWorkers);

loadAndShow();
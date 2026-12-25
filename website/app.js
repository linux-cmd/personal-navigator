const releaseRoot = "https://github.com/linux-cmd/personal-navigator/releases";
const api = "https://api.github.com/repos/linux-cmd/personal-navigator/releases?per_page=100";
const cacheKey = "personal-navigator-release-cache-v2";

function installer(release) {
  return Array.isArray(release.assets) && release.assets.find((asset) =>
    /^PersonalNavigator-Setup-[\dA-Za-z.+-]+-win-x64\.exe$/.test(asset?.name),
  );
}

function releaseUrl(kind, tag, name) {
  const release = `${releaseRoot}/${kind}/${encodeURIComponent(tag)}`;
  return name ? `${release}/${encodeURIComponent(name)}` : release;
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => (node.textContent = value));
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString(undefined, {
    year: "numeric", month: "long", day: "numeric",
  });
}

function applyReleases(releases, cached = false) {
  if (!Array.isArray(releases)) throw new Error("Release list was unavailable.");
  const published = releases.filter((release) =>
    release && !release.draft && typeof release.tag_name === "string" && /^[\dA-Za-z][\dA-Za-z.+_-]*$/.test(release.tag_name),
  );
  if (!published.length) throw new Error("No published release was available.");
  const stable = published.find((release) => !release.prerelease && installer(release));
  const history = document.querySelector("[data-release-history]");

  if (history) {
    const cards = published.map((release) => {
      const setup = installer(release);
      const kind = release.prerelease ? "Prerelease" : "Stable";
      const card = element("article", "", "panel release-card");
      const links = element("p");
      if (setup) {
        const download = element("a", `Download ${setup.name}`, "button button-primary");
        download.href = releaseUrl("download", release.tag_name, setup.name);
        links.append(download, " ");
      } else {
        links.append("No setup installer was published for this version. ");
      }
      const details = element("a", "GitHub Release");
      details.href = releaseUrl("tag", release.tag_name);
      links.append(details);
      card.append(
        element("p", `${kind} · ${formatDate(release.published_at)}`),
        element("h2", release.tag_name),
        element("pre", release.body || "No release notes supplied."),
        links,
      );
      return card;
    });
    if (cached) cards.unshift(element("p", "Showing the last saved release list."));
    history.replaceChildren(...cards);
  }

  if (!stable) {
    setText("[data-download-note]", "No stable installer was listed. See GitHub Releases for available downloads.");
    return;
  }
  const asset = installer(stable);
  const version = stable.tag_name.replace(/^v/, "");
  setText("#release-version,[data-release-version]", `Version ${version}`);
  setText("#release-size,[data-release-size]", Number.isFinite(asset.size)
    ? `${(asset.size / 1024 / 1024).toFixed(1)} MB`
    : "");
  setText("[data-release-date]", formatDate(stable.published_at));
  setText("[data-release-file]", asset.name);
  setText("[data-release-checksum]", typeof asset.digest === "string" && /^sha256:[a-f0-9]{64}$/i.test(asset.digest)
    ? asset.digest.slice(7)
    : "See SHA256SUMS.txt in the GitHub release");
  document.querySelectorAll("[data-latest-download]").forEach((link) => {
    link.href = releaseUrl("download", stable.tag_name, asset.name);
  });
  setText("[data-download-label]", "Download Windows installer (.exe)");
  setText("[data-download-note]", cached
    ? "Showing the last saved installer. Check GitHub Releases for newer versions."
    : "Setup wizard available. No ZIP extraction or command line required.");
}

async function loadReleases() {
  try {
    const response = await fetch(api, { headers: { Accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const releases = await response.json();
    applyReleases(releases);
    try {
      localStorage.setItem(cacheKey, JSON.stringify(releases));
    } catch {
      // The release list still works when storage is disabled or full.
    }
  } catch {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        applyReleases(JSON.parse(cached), true);
        return;
      }
    } catch {
      // Keep the page's GitHub links usable if the cache cannot be read.
    }
    setText("[data-download-note]", "Release details are temporarily unavailable. Open GitHub Releases below.");
    const status = document.querySelector("[data-release-status]");
    if (status) status.textContent = "Live release history is temporarily unavailable. ";
  }
}

if (document.querySelector("[data-latest-download],[data-release-history]")) {
  loadReleases();
}

if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.documentElement.classList.add("animate-reveal");
  document.querySelectorAll(".reveal").forEach((element) => observer.observe(element));
}

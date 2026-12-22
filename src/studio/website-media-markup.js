import { safeVideoUrl, safeAudioUrl, safeVideoCaptionsUrl } from "./media-library.js";
import { safeImageSource } from "./website-images.js";

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

export function renderWebsiteMediaMarkup(section = {}) {
  const videoSource = safeVideoUrl(section.videoUrl);
  const audioSource = safeAudioUrl(section.audioUrl);
  const poster = safeImageSource(section.image || section.heroBackgroundImage);
  const captionsSource = safeVideoCaptionsUrl(section.videoCaptionsUrl);
  const captionsLanguageCandidate = String(section.videoCaptionsLanguage || "en").trim().slice(0, 12);
  const captionsLanguage = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(captionsLanguageCandidate) ? captionsLanguageCandidate : "en";
  const videoCaption = escapeHTML(section.videoCaption || "");
  const audioCaption = escapeHTML(section.audioCaption || "");
  const videoTranscript = String(section.videoTranscript || "").trim().slice(0, 10000);
  const audioTranscript = String(section.audioTranscript || "").trim().slice(0, 10000);
  const videoTranscriptHTML = videoTranscript ? '<details class="media-transcript"><summary>Read video transcript</summary><p>' + escapeHTML(videoTranscript).replace(/\\r\\n?/g, "\\n").replace(/\\n/g, "<br>") + "</p></details>" : "";
  const audioTranscriptHTML = audioTranscript ? '<details class="media-transcript"><summary>Read audio transcript</summary><p>' + escapeHTML(audioTranscript).replace(/\\r\\n?/g, "\\n").replace(/\\n/g, "<br>") + "</p></details>" : "";
  const videoLabel = escapeHTML(section.videoCaption || section.title || "Video");
  const audioLabel = escapeHTML(section.audioCaption || section.title || "Audio");
  const video = videoSource
    ? '<figure class="section-media" style="margin:16px 0;max-width:100%"><video controls playsinline preload="none" referrerpolicy="no-referrer" aria-label="' +
      videoLabel + '" style="display:block;width:100%;max-height:480px;border-radius:12px;object-fit:contain"' +
      (poster ? ' poster="' + escapeHTML(poster) + '"' : "") +
      '><source src="' + escapeHTML(videoSource) + '">' +
      (captionsSource ? '<track kind="captions" src="' + escapeHTML(captionsSource) + '" srclang="' + escapeHTML(captionsLanguage) + '" label="Captions" default>' : "") +
      '</video>' +
      (videoCaption ? "<figcaption>" + videoCaption + "</figcaption>" : "") + "</figure>"
    : "";
  const audio = audioSource
    ? '<figure class="section-media" style="margin:16px 0;max-width:100%"><audio controls preload="none" referrerpolicy="no-referrer" aria-label="' +
      audioLabel + '" style="display:block;width:100%"><source src="' + escapeHTML(audioSource) + '"></audio>' +
      (audioCaption ? "<figcaption>" + audioCaption + "</figcaption>" : "") + "</figure>"
    : "";
  return video + videoTranscriptHTML + audio + audioTranscriptHTML;
}

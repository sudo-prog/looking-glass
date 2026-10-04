# Bookmark Import Guide

This document briefly describes the import workflow for bookmarks, X archive, and GitHub stars.
- X archive: `parseXArchive()` (see `src/bookmarks/xArchiveParser.js`).
- Dedup: `dedupeByUrl()` (see `src/bookmarks/bookmarkDedupe.js`).
- GitHub stars: `fetchStars()` (see `src/bookmarks/githubStarsImport.js`).

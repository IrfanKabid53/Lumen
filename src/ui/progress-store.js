// Learning progress (lessons, quizzes, challenges, events) persisted in the same localStorage blob as the app state.
import { data, persist } from "./store.js";

const P = () => (data.prefs.progress ||= { lessons: {}, quiz: {}, challenges: {}, events: {}, favourites: [], diagnose: { right: 0, total: 0 }, stamp: {} });

export function markEvent(name) { const p = P(); p.events[name] = (p.events[name] || 0) + 1; p.stamp[name] ||= Date.now(); persist(); }
export function lessonDone(id, on = true) { const p = P(); if (on) p.lessons[id] = Date.now(); else delete p.lessons[id]; persist(); }
export function quizScore(id, score, total) { const p = P(); const prev = p.quiz[id]; if (!prev || score >= prev.score) p.quiz[id] = { score, total, time: Date.now() }; persist(); }
export function challengeDone(id, stars) { const p = P(); if (!p.challenges[id] || stars > p.challenges[id].stars) p.challenges[id] = { stars, time: Date.now() }; persist(); }
export function diagnoseResult(ok) { const p = P(); p.diagnose.total++; if (ok) p.diagnose.right++; persist(); }
export function toggleFavourite(name, state) {
  const p = P(); const i = p.favourites.findIndex((f) => f.name === name);
  if (i >= 0) p.favourites.splice(i, 1); else p.favourites.unshift({ name, state: JSON.parse(JSON.stringify(state)), time: Date.now() });
  persist(); return i < 0;
}
export const progress = P;

export const ACHIEVEMENTS = [
  { id: "first-exp", name: "First experiment", desc: "Save an experiment.", test: (p) => (p.events.experiment || 0) >= 1 },
  { id: "five-exp", name: "Lab rat", desc: "Save 5 experiments.", test: (p) => (p.events.experiment || 0) >= 5 },
  { id: "lesson1", name: "Student", desc: "Complete a lesson.", test: (p) => Object.keys(p.lessons).length >= 1 },
  { id: "lessons8", name: "Dedicated learner", desc: "Complete 8 lessons.", test: (p) => Object.keys(p.lessons).length >= 8 },
  { id: "quiz", name: "Quiz ace", desc: "Score full marks on a knowledge check.", test: (p) => Object.values(p.quiz).some((q) => q.score === q.total) },
  { id: "chal1", name: "First mission", desc: "Complete a challenge.", test: (p) => Object.keys(p.challenges).length >= 1 },
  { id: "chal5", name: "Field photographer", desc: "Complete 5 challenges.", test: (p) => Object.keys(p.challenges).length >= 5 },
  { id: "diag5", name: "Photo detective", desc: "Diagnose 5 problem photos correctly.", test: (p) => p.diagnose.right >= 5 },
  { id: "exif", name: "Metadata sleuth", desc: "Read the EXIF data of one of your own photos.", test: (p) => (p.events.exif || 0) >= 1 },
  { id: "fav", name: "Collector", desc: "Favourite a camera configuration.", test: (p) => p.favourites.length >= 1 },
];

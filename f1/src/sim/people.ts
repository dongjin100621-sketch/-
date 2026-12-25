import type { Person } from './race';
/** 가상의 팀과 선수. 실제 F1 팀·선수 이름은 상표·초상권 때문에 쓰지 않는다. */
export interface Team { name: string; base: string; accent: string; dark: string }
export const TEAMS: Team[] = [
  { name: '로소 코르사', base: '#c8102e', accent: '#ffd23f', dark: '#1a1012' },
  { name: '아르젠트', base: '#b9c4c6', accent: '#12b8a6', dark: '#101416' },
  { name: '미드나이트', base: '#16244f', accent: '#ff3b30', dark: '#0b1024' },
  { name: '파파야', base: '#ff7a00', accent: '#17c3f2', dark: '#1b1b1f' },
  { name: '브리티시 그린', base: '#0b5d49', accent: '#c7f04c', dark: '#071d17' },
  { name: '아쥐르', base: '#1577ff', accent: '#ff6fb5', dark: '#0c1636' },
  { name: '노스 스타', base: '#e9edf2', accent: '#e4002b', dark: '#1b1d22' },
  { name: '코발트', base: '#0a3fd1', accent: '#f2f5ff', dark: '#081243' },
  { name: '네온 랩', base: '#37e04b', accent: '#0e120e', dark: '#101410' },
  { name: '한강 레이싱', base: '#6b2fd6', accent: '#ffb000', dark: '#160c2c' },
];
const N: [string, string, number][] = [
  ['ROS', '로시', 16], ['VAL', '발렌티', 27], ['KEL', '켈러', 63], ['BRA', '브란트', 12], ['VDM', '판데르메르', 3], ['ITO', '이토', 22], ['HAR', '하퍼', 4], ['QUI', '퀸', 81], ['ALV', '알바레스', 14], ['STE', '스틸', 18],
  ['MOR', '모로', 10], ['DUB', '뒤부아', 43], ['LIN', '린드', 20], ['OCO', '오코너', 87], ['ALB', '알브레히트', 23], ['SOU', '소자', 55], ['NOV', '노바크', 77], ['PET', '페테르', 5], ['KIM', '김도윤', 7], ['SEO', '서지안', 30],
];
export const PEOPLE: Person[] = N.map(([code, name, num], i) => ({ code, name, num, team: Math.floor(i / 2) }));

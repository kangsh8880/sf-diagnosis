/* config.js — 배포 전 한 번만 고치는 설정
   gasUrl : GAS 웹앱 주소(https://script.google.com/macros/s/…/exec). 비워 두면 '로컬 시험 모드'(이 기기 브라우저에만 저장)
   title  : 화면 제목(회사명 대신 '귀사' 사용)
   defTarget : 응답자가 목표 수준을 고르지 않은 문항의 기본 목표(1~5) */
var SFD_CONFIG = {
  gasUrl: 'https://script.google.com/macros/s/AKfycbwHVRMjMSJ-re9laYXJko795s1-Y3OhyY703g1ulVz2glnI0sY_3DebEcs40g3oUHRB/exec',
  title: '귀사 스마트팩토리 수준 진단',
  defTarget: 4,
  version: 'v1.2'
};

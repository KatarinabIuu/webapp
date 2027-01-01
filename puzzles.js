// One native dialog keeps tab focus and pointer input inside the active puzzle.
const puzzleDialog = document.getElementById('puzzle-modal');
const puzzleCard = document.getElementById('puzzle-card');
let puzzleEntry = '';
let puzzleResetTimer = null;

function openPuzzleDialog(title, tag, contents) {
  puzzleEntry = '';
  puzzleCard.innerHTML = `
    <div class="puzzle-heading">
      <h2 id="puzzle-title">${title}</h2>
      <span>${tag}</span>
    </div>
    ${contents}
  `;
  puzzleDialog.setAttribute('aria-labelledby', 'puzzle-title');
  window.gameState.isModalOpen = true;
  puzzleDialog.showModal();
}

function closePuzzleModal() {
  clearTimeout(puzzleResetTimer);
  puzzleResetTimer = null;
  puzzleDialog.close();
  window.gameState.isModalOpen = false;
  resetIdleTimer();
}

puzzleDialog.addEventListener('click', event => event.stopPropagation());
puzzleDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closePuzzleModal();
});
puzzleDialog.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  const key = event.key === 'Backspace' ? 'clear' : event.key;
  if (!/^(?:[0-9]|clear)$/.test(key)) return;
  event.preventDefault();
  event.stopPropagation();
  if (!event.repeat) puzzleCard.querySelector(`[data-key="${key}"]`)?.click();
});

function puzzleDisplay(length) {
  return `<output aria-label="입력한 번호" data-length="${length}">${'_'.repeat(length)}</output>`;
}

function puzzleKeypad(press, clear) {
  const digit = n => `<button data-key="${n}" onclick="${press}('${n}')">${n}</button>`;
  return `
    <div class="puzzle-keypad">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit).join('')}
      <button data-key="clear" onclick="${clear}()">지우기</button>
      ${digit(0)}
      <button onclick="closePuzzleModal()">닫기</button>
    </div>
  `;
}

// Update only the readout. Replacing the keys on every press loses keyboard focus.
function clearPuzzleEntry() {
  clearTimeout(puzzleResetTimer);
  puzzleResetTimer = null;
  puzzleEntry = '';
  const display = puzzleCard.querySelector('output');
  display.textContent = '_'.repeat(Number(display.dataset.length));
  display.classList.remove('wrong');
}

function enterPuzzleDigit(digit, answer, delay, onError) {
  if (puzzleResetTimer !== null) return false;
  audio.playClick();
  puzzleEntry += digit;
  const display = puzzleCard.querySelector('output');
  display.textContent = puzzleEntry.padEnd(answer.length, '_');
  if (puzzleEntry.length < answer.length) return false;
  if (puzzleEntry === answer) return true;
  display.classList.add('wrong');
  display.textContent = '입력 오류';
  puzzleResetTimer = setTimeout(() => {
    clearPuzzleEntry();
    onError?.();
  }, delay);
  return false;
}

function handleB2Breaker() {
  if (!window.gameState.flags.b2PowerOn) {
    window.gameState.flags.b2PowerOn = true;
    audio.playPowerOnSound();
    showToast('배전반 메인 전력 복구 완료');
  } else {
    audio.playClick();
  }
}

function handleB2Door() {
  if (!window.gameState.flags.b2PowerOn) {
    audio.playClick();
    showToast('잠겨 있다.');
    return;
  }
  audio.playDoorOpen();
  scheduleRoom('B2_open', 300);
}

function handleB1BossDoor() {
  const flags = window.gameState.flags;
  if (!flags.b1RoomPuzzleSolved || !flags.b1RightLeverFound) {
    audio.playClick();
    showToast('잠겨 있다.');
    return;
  }
  flags.b1BossDoorUnlocked = true;
  audio.playDoorOpen();
  scheduleRoom('library_boss', 250);
}

function openB1ClueModal() {
  audio.playClick();
  openPuzzleDialog('기술자의 일지', 'ENGINEER LOG', `
    <div class="puzzle-note">
      <h3>정전 시 비상 전압 분배기 복구 순서</h3>
      <ol>
        <li>홀수 중 가장 작은 소수</li>
        <li>모든 소수 중 가장 작은 수</li>
        <li>1부터 4까지 남은 유일한 홀수</li>
        <li>2의 제곱 (2²)</li>
      </ol>
    </div>
    <button onclick="closePuzzleModal()">닫기</button>
  `);
}

function openB1RoomPuzzle() {
  if (window.gameState.flags.b1RoomPuzzleSolved) {
    showToast('동력 제어반 회로가 이미 정상 가동 중입니다.');
    return;
  }
  renderB1PuzzleUI();
}

function renderB1PuzzleUI() {
  openPuzzleDialog('동력 제어반', 'VOLTAGE BREAKER', `
    <p>작업대에 놓인 일지를 참고해 스위치 4개를 순서대로 누르세요.</p>
    ${puzzleDisplay(4)}
    <div class="puzzle-switches">
      ${[1, 2, 3, 4].map(n => `<button data-key="${n}" onclick="pressB1Switch(${n})">SW ${n}</button>`).join('')}
    </div>
    <div class="puzzle-actions">
      <button data-key="clear" onclick="resetB1Puzzle()">초기화</button>
      <button onclick="closePuzzleModal()">닫기</button>
    </div>
  `);
}

function pressB1Switch(num) {
  if (!enterPuzzleDigit(num, '3214', 350, () => audio.playClick())) return;
  window.gameState.flags.b1RoomPuzzleSolved = true;
  audio.playPowerOnSound();
  closePuzzleModal();
  showToast('동력 제어반 전압 회로 연결 완료');
}

function resetB1Puzzle() {
  clearPuzzleEntry();
}

function handleB1RightLocker() {
  if (window.gameState.flags.b1RightLeverFound) {
    audio.playClick();
    return;
  }
  renderB1LockerUI();
}

function renderB1LockerUI() {
  openPuzzleDialog('사물함 잠금장치', 'DIAL LOCK', `
    <div class="puzzle-engraving">
      <p>녹슨 손잡이에 글귀가 새겨져 있다.</p>
      <ol>
        <li>1보다 큰 첫 번째 제곱수</li>
        <li>0~9의 가운데 두 수 중 큰 수</li>
        <li>3²</li>
      </ol>
    </div>
    ${puzzleDisplay(3)}
    ${puzzleKeypad('pressLockerNum', 'clearLockerNum')}
  `);
}

function pressLockerNum(n) {
  if (!enterPuzzleDigit(n, '459', 350)) return;
  window.gameState.flags.b1RightLeverFound = true;
  addItem('비상 계단 레버', '레버');
  audio.playItemPickup();
  closePuzzleModal();
  showToast('비상 계단 레버 획득');
}

function clearLockerNum() {
  clearPuzzleEntry();
}

function handleLibraryBossBook() {
  window.gameState.flags.libraryBossClueFound = true;
  audio.playPageFlip();
  showToast('“서재 왼쪽 책장 맨 아래, 검은 책 뒤를 봐.”');
}

function handleLibrarySecretShelf() {
  const flags = window.gameState.flags;
  if (!flags.libraryBossClueFound || flags.libraryKeyFound) {
    audio.playClick();
    return;
  }
  flags.libraryKeyFound = true;
  addItem('식당 열쇠', '열쇠');
  audio.playItemPickup();
  showToast('식당 열쇠 획득');
}

function handleLibraryDoor() {
  if (!window.gameState.flags.libraryKeyFound) {
    audio.playClick();
    showToast('잠겨 있다.');
    return;
  }
  window.gameState.flags.libraryDoorOpen = true;
  audio.playDoorOpen();
  scheduleRoom('restaurant', 200);
}

function openVendingPuzzle() {
  audio.playClick();
  openPuzzleDialog('자판기 관리 일지', 'VENDING LOG', `
    <p>자판기 배출구에서 찢어진 쪽지가 떨어졌다.</p>
    <div class="puzzle-note">
      <h3>비상구 보안 번호</h3>
      <p>앞 두 자리 (X) &nbsp; 7 × 8 = ?</p>
      <p>뒤 두 자리 (Y) &nbsp; 100 − 63 = ?</p>
      <strong>PASSWORD = [ X ][ Y ]</strong>
    </div>
    <button onclick="closePuzzleModal()">닫기</button>
  `);
}

function openRestaurantKeypad() {
  if (window.gameState.flags.restaurantDoorOpen) {
    audio.playWalking();
    scheduleRoom('EXIT', 200);
    return;
  }
  renderKeypadUI();
}

function renderKeypadUI() {
  openPuzzleDialog('비상구 보안 번호', 'EXIT DOOR LOCK', `
    ${puzzleDisplay(4)}
    ${puzzleKeypad('pressKeypadNum', 'clearKeypadNum')}
  `);
}

function pressKeypadNum(n) {
  if (!enterPuzzleDigit(n, '5637', 300)) return;
  window.gameState.flags.restaurantDoorOpen = true;
  audio.playDoorOpen();
  closePuzzleModal();
  scheduleRoom('EXIT', 250);
}

function clearKeypadNum() {
  clearPuzzleEntry();
}

function handleGoToRestaurantToilet() {
  if (!window.gameState.flags.restaurantToiletSoundPlayed) {
    window.gameState.flags.restaurantToiletSoundPlayed = true;
    audio.playGirlSad();
  } else {
    audio.playWalking();
  }
  scheduleRoom('restaurant_toilet', 200);
}

function handleToiletMirror() {
  if (!window.gameState.flags.toiletMirrorBroken) {
    window.gameState.flags.toiletMirrorBroken = true;
    audio.playGlassBreak();
    showToast('거울에 금이 가며 깨지는 소리가 울렸습니다.');
  } else {
    audio.playClick();
  }
}

function handleToiletFloorTile() {
  if (!window.gameState.flags.toiletKeycardFound) {
    window.gameState.flags.toiletKeycardFound = true;
    addItem('EXIT 마스터 키카드', '키카드');
    audio.playItemPickup();
    showToast('EXIT 마스터 키카드 획득');
  } else {
    audio.playClick();
  }
}

function handleExitFireCabinet() {
  if (!window.gameState.flags.exitBreakerPulled) {
    window.gameState.flags.exitBreakerPulled = true;
    audio.playItemPickup();
    showToast('소화전 비상 전원 해제 완료');
  } else {
    audio.playClick();
  }
}

function handleFinalExitDoor() {
  const flags = window.gameState.flags;
  if (!flags.exitBreakerPulled || !flags.toiletKeycardFound) {
    audio.playClick();
    showToast('잠겨 있다.');
    return;
  }
  window.gameState.isGameClear = true;
  audio.playDoorOpen();
  showEndScreen('gameclear-layer');
}

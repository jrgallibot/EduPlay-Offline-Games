import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  playSoundEffect,
  startBackgroundMusic,
  stopBackgroundMusic,
  playWinMusic,
  playLoseMusic,
  cleanupAudio,
} from '../../utils/sound';
import { getGameProgress, updateGameProgress } from '../../database/db';
import { getDifficulty, getDifficultyLabel, Difficulty } from '../../utils/difficulty';
import { RewardModal } from '../../components/RewardModal';
import { GameGuide } from '../../components/GameGuide';
import { ScreenTimeGate } from '../../components/ScreenTimeGate';
import { useGameSession } from '../../hooks/useGameSession';
import { COLORS } from '../../theme/colors';

type BlockType = 'MOVE' | 'TURN RIGHT' | 'TURN LEFT';

interface CodeLevel {
  id: number;
  goal: string;
  hint: string;
  blocks: BlockType[];
  gridSize: { rows: number; cols: number };
  robotStart: { row: number; col: number };
  startDir: number; // 0=right, 1=down, 2=left, 3=up
  starPosition: { row: number; col: number };
  obstacles: Array<{ row: number; col: number }>;
}

const HANDCRAFTED_LEVELS: CodeLevel[] = [
  {
    id: 1,
    goal: 'Straight Ahead! Reach the star ⭐',
    hint: 'Tap MOVE twice, then tap Run Code.',
    blocks: ['MOVE'],
    gridSize: { rows: 3, cols: 3 },
    robotStart: { row: 1, col: 0 },
    startDir: 0,
    starPosition: { row: 1, col: 2 },
    obstacles: [],
  },
  {
    id: 2,
    goal: 'Turn the Corner! Reach the star ⭐',
    hint: 'Move right twice, TURN RIGHT (to face down), then move down twice.',
    blocks: ['MOVE', 'TURN RIGHT'],
    gridSize: { rows: 3, cols: 3 },
    robotStart: { row: 0, col: 0 },
    startDir: 0,
    starPosition: { row: 2, col: 2 },
    obstacles: [],
  },
  {
    id: 3,
    goal: 'Dodge the Wall! 🧱',
    hint: 'Go around the brick wall using TURN RIGHT and TURN LEFT.',
    blocks: ['MOVE', 'TURN RIGHT', 'TURN LEFT'],
    gridSize: { rows: 3, cols: 4 },
    robotStart: { row: 0, col: 0 },
    startDir: 0,
    starPosition: { row: 0, col: 3 },
    obstacles: [{ row: 0, col: 1 }, { row: 1, col: 1 }],
  },
  {
    id: 4,
    goal: 'Zig-Zag Maze! 🤖',
    hint: 'Use TURN LEFT and TURN RIGHT to weave around the bricks.',
    blocks: ['MOVE', 'TURN RIGHT', 'TURN LEFT'],
    gridSize: { rows: 4, cols: 4 },
    robotStart: { row: 3, col: 0 },
    startDir: 0,
    starPosition: { row: 0, col: 3 },
    obstacles: [{ row: 3, col: 2 }, { row: 1, col: 1 }, { row: 1, col: 2 }],
  },
  {
    id: 5,
    goal: 'U-Turn Challenge! 🔄',
    hint: 'Walk right to the opening, go up, then turn left back to the star!',
    blocks: ['MOVE', 'TURN RIGHT', 'TURN LEFT'],
    gridSize: { rows: 4, cols: 4 },
    robotStart: { row: 2, col: 0 },
    startDir: 0,
    starPosition: { row: 0, col: 0 },
    obstacles: [{ row: 1, col: 0 }, { row: 1, col: 1 }, { row: 1, col: 2 }],
  },
  {
    id: 6,
    goal: 'Master Coder Labyrinth! 🏆',
    hint: 'Plan each turn carefully through the 4×4 obstacle course!',
    blocks: ['MOVE', 'TURN RIGHT', 'TURN LEFT'],
    gridSize: { rows: 4, cols: 4 },
    robotStart: { row: 0, col: 0 },
    startDir: 1,
    starPosition: { row: 3, col: 3 },
    obstacles: [
      { row: 0, col: 2 },
      { row: 1, col: 1 },
      { row: 2, col: 1 },
      { row: 2, col: 3 },
    ],
  },
];

// Verify grid reachability via BFS so infinite procedural levels are 100% solvable
function isReachable(
  rows: number,
  cols: number,
  start: { row: number; col: number },
  star: { row: number; col: number },
  obstacles: Array<{ row: number; col: number }>
): boolean {
  const blocked = new Set(obstacles.map((o) => `${o.row},${o.col}`));
  const visited = new Set<string>([`${start.row},${start.col}`]);
  const queue = [start];
  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.row === star.row && cur.col === star.col) return true;
    for (const [dr, dc] of dirs) {
      const nr = cur.row + dr;
      const nc = cur.col + dc;
      const key = `${nr},${nc}`;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !blocked.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }
  return false;
}

/**
 * Generates any level number (1..infinity) with difficulty-aware complexity.
 * On Easy mode: 3x3 grid, 0-1 obstacles, super clear short path!
 */
function buildLevel(levelNumber: number, difficulty: Difficulty): CodeLevel {
  const safeNum = Math.max(1, levelNumber);

  // Handcrafted early levels (simplified on Easy mode by removing extra walls)
  if (safeNum <= HANDCRAFTED_LEVELS.length) {
    const base = HANDCRAFTED_LEVELS[safeNum - 1];
    if (difficulty === 'easy') {
      return {
        ...base,
        obstacles: base.obstacles.slice(0, safeNum <= 2 ? 0 : 1),
      };
    }
    return base;
  }

  // Deterministic pseudo-random seeded by levelNumber for infinite procedural levels 7..∞
  let seed = safeNum * 2654435761;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const rows = difficulty === 'easy' ? 3 : 4;
  const cols = difficulty === 'easy' ? 3 : 4;
  const maxObstacles = difficulty === 'easy' ? 1 : difficulty === 'hard' ? 4 : 2;

  const corners = [
    { row: 0, col: 0, dir: 0 },
    { row: rows - 1, col: 0, dir: 0 },
    { row: 0, col: cols - 1, dir: 1 },
    { row: rows - 1, col: cols - 1, dir: 3 },
  ];
  const startPick = corners[Math.floor(nextRand() * corners.length)];
  const robotStart = { row: startPick.row, col: startPick.col };

  let starPosition = { row: rows - 1 - robotStart.row, col: cols - 1 - robotStart.col };
  if (difficulty === 'easy') {
    // Keep path short & fun on Easy
    starPosition = {
      row: Math.floor(nextRand() * rows),
      col: Math.floor(nextRand() * cols),
    };
    if (starPosition.row === robotStart.row && starPosition.col === robotStart.col) {
      starPosition = { row: rows - 1, col: cols - 1 };
    }
  }

  const obstacles: Array<{ row: number; col: number }> = [];
  for (let attempt = 0; attempt < 25 && obstacles.length < maxObstacles; attempt++) {
    const cand = {
      row: Math.floor(nextRand() * rows),
      col: Math.floor(nextRand() * cols),
    };
    const isStartOrStar =
      (cand.row === robotStart.row && cand.col === robotStart.col) ||
      (cand.row === starPosition.row && cand.col === starPosition.col);
    const exists = obstacles.some((o) => o.row === cand.row && o.col === cand.col);
    if (!isStartOrStar && !exists) {
      const candidateList = [...obstacles, cand];
      if (isReachable(rows, cols, robotStart, starPosition, candidateList)) {
        obstacles.push(cand);
      }
    }
  }

  return {
    id: safeNum,
    goal: `Endless Coding Level ${safeNum}! Reach the ⭐`,
    hint:
      difficulty === 'easy'
        ? 'Use MOVE and TURN to walk straight to the star!'
        : 'Plan your turns carefully to navigate around any brick walls 🧱.',
    blocks: ['MOVE', 'TURN RIGHT', 'TURN LEFT'],
    gridSize: { rows, cols },
    robotStart,
    startDir: startPick.dir,
    starPosition,
    obstacles,
  };
}

const CodeBlocksGame: React.FC = () => {
  const [levelNumber, setLevelNumber] = useState(1);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getDifficulty());
  const [level, setLevel] = useState<CodeLevel>(() => buildLevel(1, getDifficulty()));
  const [score, setScore] = useState(0);
  const [program, setProgram] = useState<BlockType[]>([]);
  const [robotPos, setRobotPos] = useState(level.robotStart);
  const [robotDir, setRobotDir] = useState(level.startDir);
  const [isRunning, setIsRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [levelWon, setLevelWon] = useState(false);
  const [showReward, setShowReward] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const cancelledRef = useRef(false);

  const { timeLimitReached, recordAnswer, recordLevelComplete, grantExtraTime } =
    useGameSession('code', 'Junior Robot Coder');

  const applyLevel = useCallback((lvlNum: number, diff: Difficulty) => {
    const safeNum = Math.max(1, lvlNum);
    const built = buildLevel(safeNum, diff);
    setLevelNumber(safeNum);
    setLevel(built);
    setRobotPos(built.robotStart);
    setRobotDir(built.startDir);
    setProgram([]);
    setStatusMsg(null);
    setLevelWon(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const latest = getDifficulty();
      setDifficulty(latest);
      return () => {
        cancelledRef.current = true;
        cleanupAudio();
      };
    }, [])
  );

  useEffect(() => {
    cancelledRef.current = false;
    (async () => {
      const diff = getDifficulty();
      setDifficulty(diff);
      const progress = await getGameProgress('code');
      if (cancelledRef.current) return;
      if (progress) {
        setScore(progress.score);
        applyLevel(Math.max(1, progress.level), diff);
      } else {
        applyLevel(1, diff);
      }
    })();
    startBackgroundMusic();
    return () => {
      cancelledRef.current = true;
      stopBackgroundMusic();
    };
  }, [applyLevel]);

  const resetAll = () => {
    setRobotPos(level.robotStart);
    setRobotDir(level.startDir);
    setProgram([]);
    setStatusMsg(null);
    setLevelWon(false);
  };

  const addBlock = (block: BlockType) => {
    if (isRunning || program.length >= 24) return;
    playSoundEffect('click');
    setStatusMsg(null);
    setProgram((prev) => [...prev, block]);
  };

  const removeLastBlock = () => {
    if (isRunning) return;
    setStatusMsg(null);
    setProgram((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
  };

  const runProgram = async () => {
    if (program.length === 0 || isRunning) return;
    setIsRunning(true);
    setStatusMsg(null);
    setLevelWon(false);

    let pos = { ...level.robotStart };
    let dir = level.startDir;
    setRobotPos({ ...pos });
    setRobotDir(dir);

    for (const block of program) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (cancelledRef.current) return;

      if (block === 'MOVE') {
        if (dir === 0) pos.col++;
        else if (dir === 1) pos.row++;
        else if (dir === 2) pos.col--;
        else if (dir === 3) pos.row--;

        const outOfBounds =
          pos.row < 0 ||
          pos.row >= level.gridSize.rows ||
          pos.col < 0 ||
          pos.col >= level.gridSize.cols;
        const hitWall = level.obstacles.some(
          (obs) => obs.row === pos.row && obs.col === pos.col
        );

        if (outOfBounds || hitWall) {
          recordAnswer(false);
          await playLoseMusic();
          setIsRunning(false);
          setStatusMsg({
            text: hitWall
              ? 'Bonk! The robot bumped into a brick wall 🧱. Edit your blocks and try again!'
              : 'Oops! The robot stepped off the grid. Try turning earlier!',
            ok: false,
          });
          setRobotPos(level.robotStart);
          setRobotDir(level.startDir);
          return;
        }
        setRobotPos({ ...pos });
        playSoundEffect('click');
      } else if (block === 'TURN RIGHT') {
        dir = (dir + 1) % 4;
        setRobotDir(dir);
        playSoundEffect('click');
      } else if (block === 'TURN LEFT') {
        dir = (dir + 3) % 4;
        setRobotDir(dir);
        playSoundEffect('click');
      }
    }

    const reachedStar =
      pos.row === level.starPosition.row && pos.col === level.starPosition.col;

    if (reachedStar) {
      recordAnswer(true);
      await playWinMusic();
      const newScore = score + 50;
      const nextLevelNumber = levelNumber + 1; // Truly infinite leveling!
      setScore(newScore);

      await updateGameProgress('code', {
        level: nextLevelNumber,
        score: newScore,
        stars: 3,
        completed: 1,
      });
      await recordLevelComplete(nextLevelNumber);

      setIsRunning(false);
      setLevelWon(true);
      setStatusMsg({
        text: `🎉 Level ${levelNumber} Complete! Ready for Level ${nextLevelNumber}?`,
        ok: true,
      });
      if (levelNumber % 3 === 0) {
        setShowReward(true);
      }
      return;
    }

    recordAnswer(false);
    await playLoseMusic();
    playSoundEffect('wrong');
    setIsRunning(false);
    setStatusMsg({
      text: 'Almost there! The robot stopped short of the ⭐. Adjust blocks and Run again.',
      ok: false,
    });
    setRobotPos(level.robotStart);
    setRobotDir(level.startDir);
  };

  const robotArrow = ['➡️', '⬇️', '⬅️', '⬆️'][robotDir];

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          Level {levelNumber} | Score: {score} | {getDifficultyLabel(difficulty)}
        </Text>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => setShowGuide(true)}
          accessibilityRole="button"
          accessibilityLabel="How to play Code Blocks"
        >
          <Text style={styles.helpBtnText}>?</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.objectiveBox}>
          <Text style={styles.objectiveTitle}>{level.goal}</Text>
          <Text style={styles.levelHint}>💡 Hint: {level.hint}</Text>
        </View>

        <View style={styles.gameContainer}>
          <View style={styles.grid}>
            {Array.from({ length: level.gridSize.rows }).map((_, row) => (
              <View key={row} style={styles.gridRow}>
                {Array.from({ length: level.gridSize.cols }).map((__, col) => {
                  const isRobot = robotPos.row === row && robotPos.col === col;
                  const isStar =
                    level.starPosition.row === row && level.starPosition.col === col;
                  const isObstacle = level.obstacles.some(
                    (obs) => obs.row === row && obs.col === col
                  );

                  return (
                    <View
                      key={col}
                      style={[
                        styles.gridCell,
                        isObstacle && styles.obstacleCell,
                        isStar && styles.starCell,
                      ]}
                    >
                      {isRobot ? (
                        <Text style={styles.robotIcon}>🤖{robotArrow}</Text>
                      ) : isStar ? (
                        <Text style={styles.starIcon}>⭐</Text>
                      ) : isObstacle ? (
                        <Text style={styles.obstacleIcon}>🧱</Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>

          {statusMsg ? (
            <View style={[styles.statusBox, statusMsg.ok ? styles.statusOk : styles.statusBad]}>
              <Text style={styles.statusText}>{statusMsg.text}</Text>
              {levelWon ? (
                <TouchableOpacity
                  style={styles.nextLevelBtn}
                  onPress={() => applyLevel(levelNumber + 1, getDifficulty())}
                  accessibilityRole="button"
                >
                  <Text style={styles.nextLevelBtnText}>
                    Next Level (Level {levelNumber + 1}) →
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <View style={styles.blocksSection}>
            <Text style={styles.sectionTitle}>Tap Blocks to Add:</Text>
            <View style={styles.blocksContainer}>
              {level.blocks.map((block) => (
                <TouchableOpacity
                  key={block}
                  style={styles.blockButton}
                  onPress={() => addBlock(block)}
                  disabled={isRunning}
                  accessibilityRole="button"
                >
                  <Text style={styles.blockText}>+ {block}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.programSection}>
            <Text style={styles.sectionTitle}>Your Program ({program.length}/24):</Text>
            <View style={styles.programContainer}>
              {program.length === 0 ? (
                <Text style={styles.emptyText}>Tap blocks above to build your code!</Text>
              ) : (
                <View style={styles.programWrap}>
                  {program.map((block, index) => (
                    <View key={index} style={styles.programBlock}>
                      <Text style={styles.programBlockText}>
                        {index + 1}. {block}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>

          <View style={styles.controls}>
            <TouchableOpacity
              style={[styles.removeButton, (isRunning || program.length === 0) && styles.btnDim]}
              onPress={removeLastBlock}
              disabled={isRunning || program.length === 0}
              accessibilityRole="button"
            >
              <Text style={styles.controlText}>↩ Undo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.runButton, (isRunning || program.length === 0) && styles.btnDim]}
              onPress={runProgram}
              disabled={isRunning || program.length === 0}
              accessibilityRole="button"
            >
              <Text style={styles.controlText}>{isRunning ? 'Running...' : '▶️ Run Code'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.resetButton}
            onPress={resetAll}
            disabled={isRunning}
            accessibilityRole="button"
          >
            <Text style={styles.resetButtonText}>🔄 Clear & Reset</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <RewardModal
        visible={showReward}
        rewardName="Coding Master!"
        rewardIcon="🚀"
        onClose={() => setShowReward(false)}
      />

      <ScreenTimeGate visible={timeLimitReached} onGrantExtraTime={grantExtraTime} />

      <GameGuide
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        title="Code Blocks"
        icon="🤖"
        steps={[
          { emoji: '🎯', text: 'Guide the robot 🤖 to the star ⭐ while avoiding brick walls 🧱.' },
          { emoji: '📦', text: 'Tap MOVE, TURN RIGHT, or TURN LEFT to add code blocks.' },
          { emoji: '▶️', text: 'Tap Run Code to watch your robot execute every command!' },
          { emoji: '♾️', text: 'Infinite levels! After Level 6, brand-new solvable puzzles keep generating forever!' },
        ]}
        tips={[
          'Easy mode uses simple 3×3 grids with minimal walls for younger learners.',
          'Check the arrow next to 🤖 to see which direction it faces.',
        ]}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#161C24' },
  header: {
    backgroundColor: '#006978',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', flex: 1, textAlign: 'center' },
  helpBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 30 },
  objectiveBox: {
    backgroundColor: '#263238',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#37474F',
  },
  objectiveTitle: { fontSize: 17, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
  levelHint: { fontSize: 13, color: '#CFD8DC', lineHeight: 20 },
  gameContainer: { padding: 16, maxWidth: 500, width: '100%', alignSelf: 'center' },
  grid: {
    backgroundColor: '#212B36',
    padding: 10,
    borderRadius: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  gridRow: { flexDirection: 'row' },
  gridCell: {
    width: 68,
    height: 68,
    borderWidth: 1,
    borderColor: '#455A64',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#2C3846',
    margin: 2,
    borderRadius: 8,
  },
  obstacleCell: { backgroundColor: '#4E342E', borderColor: '#8D6E63' },
  starCell: { backgroundColor: '#3E3A1F', borderColor: COLORS.gold },
  robotIcon: { fontSize: 22 },
  starIcon: { fontSize: 32 },
  obstacleIcon: { fontSize: 28 },
  statusBox: { padding: 14, borderRadius: 14, marginBottom: 16 },
  statusOk: { backgroundColor: '#1B5E20' },
  statusBad: { backgroundColor: '#7F1D1D' },
  statusText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', textAlign: 'center', lineHeight: 20 },
  nextLevelBtn: {
    marginTop: 12,
    backgroundColor: COLORS.gold,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignSelf: 'center',
  },
  nextLevelBtnText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 15 },
  blocksSection: { marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 8 },
  blocksContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  blockButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  blockText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
  programSection: { marginBottom: 16 },
  programContainer: {
    backgroundColor: '#212B36',
    padding: 12,
    borderRadius: 12,
    minHeight: 74,
    borderWidth: 1,
    borderColor: '#37474F',
  },
  emptyText: { color: '#B0BEC5', fontSize: 14, textAlign: 'center', marginTop: 14 },
  programWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  programBlock: { backgroundColor: '#006978', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  programBlockText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  controls: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  removeButton: { backgroundColor: COLORS.orangeDark, padding: 15, borderRadius: 12, flex: 1 },
  runButton: { backgroundColor: COLORS.primaryDark, padding: 15, borderRadius: 12, flex: 1.4 },
  btnDim: { opacity: 0.5 },
  controlText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  resetButton: { backgroundColor: '#455A64', padding: 13, borderRadius: 12 },
  resetButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', textAlign: 'center' },
});

export default CodeBlocksGame;

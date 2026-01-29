"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  PoseLandmarker,
  FilesetResolver,
  DrawingUtils,
  PoseLandmarkerResult,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";

// 型定義
type PoseState = "MARU" | "BATSU" | "WAITING";
type GamePhase = "IDLE" | "COUNTDOWN" | "PLAYING" | "PAUSED" | "FINISHED";
type GameDifficulty = 0 | 1 | 2 | 3;
type GameDuration = 30 | 60 | 90;

// デバッグ情報の型定義,old_string:,old_string:,old_string:
interface DebugInfo {
  elbowDist: number;
  shoulderDist: number;
  wristDist: number;
  isCrossed: boolean;
  isElbowsOpen: boolean;
  leftWristY: number;
  velocity: number;
  holdProgress: number;
  isProcessing: boolean;
  rawPoseState: PoseState;
}

// お題データ型定義
type Question = {
  word: string;      // 表示用（通常・ハード）
  kana: string;      // 表示用（キッズ）
  category: string;  
  difficulty: 1 | 2 | 3; // 1:Kids, 2:Normal, 3:Hard
};

// お題データ (100選)
const QUESTIONS: Question[] = [
  // --- LEVEL 1: KIDS (30問) ---
  // 動物
  { word: "ゴリラ", kana: "ごりら", category: "Animal", difficulty: 1 },
  { word: "ペンギン", kana: "ぺんぎん", category: "Animal", difficulty: 1 },
  { word: "ライオン", kana: "らいおん", category: "Animal", difficulty: 1 },
  { word: "ウサギ", kana: "うさぎ", category: "Animal", difficulty: 1 },
  { word: "ゾウ", kana: "ぞう", category: "Animal", difficulty: 1 },
  { word: "ニワトリ", kana: "にわとり", category: "Animal", difficulty: 1 },
  { word: "カエル", kana: "かえる", category: "Animal", difficulty: 1 },
  { word: "ネコ", kana: "ねこ", category: "Animal", difficulty: 1 },
  { word: "イヌ", kana: "いぬ", category: "Animal", difficulty: 1 },
  { word: "サル", kana: "さる", category: "Animal", difficulty: 1 },
  // 食べ物・生活
  { word: "おにぎり", kana: "おにぎり", category: "Food", difficulty: 1 },
  { word: "ラーメン", kana: "らーめん", category: "Food", difficulty: 1 },
  { word: "ハンバーガー", kana: "はんばーがー", category: "Food", difficulty: 1 },
  { word: "アイスクリーム", kana: "あいすくりーむ", category: "Food", difficulty: 1 },
  { word: "バナナ", kana: "ばなな", category: "Food", difficulty: 1 },
  { word: "ハミガキ", kana: "はみがき", category: "Daily", difficulty: 1 },
  { word: "お風呂", kana: "おふろ", category: "Daily", difficulty: 1 },
  { word: "電話", kana: "でんわ", category: "Daily", difficulty: 1 },
  { word: "寝る", kana: "ねる", category: "Daily", difficulty: 1 },
  { word: "走る", kana: "はしる", category: "Daily", difficulty: 1 },
  // キャラ・その他
  { word: "ロボット", kana: "ろぼっと", category: "Character", difficulty: 1 },
  { word: "おばけ", kana: "おばけ", category: "Character", difficulty: 1 },
  { word: "忍者", kana: "にんじゃ", category: "Character", difficulty: 1 },
  { word: "アイドル", kana: "あいどる", category: "Job", difficulty: 1 },
  { word: "お相撲さん", kana: "おすもうさん", category: "Job", difficulty: 1 },
  { word: "野球", kana: "やきゅう", category: "Sport", difficulty: 1 },
  { word: "サッカー", kana: "さっかー", category: "Sport", difficulty: 1 },
  { word: "水泳", kana: "すいえい", category: "Sport", difficulty: 1 },
  { word: "ピアノ", kana: "ぴあの", category: "Music", difficulty: 1 },
  { word: "ドラム", kana: "どらむ", category: "Music", difficulty: 1 },

  // --- LEVEL 2: NORMAL (40問) ---
  // 職業
  { word: "YouTuber", kana: "ゆーちゅーばー", category: "Job", difficulty: 2 },
  { word: "DJ", kana: "でぃーじぇー", category: "Job", difficulty: 2 },
  { word: "美容師", kana: "びようし", category: "Job", difficulty: 2 },
  { word: "歯医者", kana: "はいしゃ", category: "Job", difficulty: 2 },
  { word: "タクシー運転手", kana: "たくしーうんてんしゅ", category: "Job", difficulty: 2 },
  { word: "オーケストラの指揮者", kana: "しきしゃ", category: "Job", difficulty: 2 },
  { word: "モデル", kana: "もでる", category: "Job", difficulty: 2 },
  { word: "大工", kana: "だいく", category: "Job", difficulty: 2 },
  { word: "マジシャン", kana: "まじしゃん", category: "Job", difficulty: 2 },
  { word: "泥棒", kana: "どろぼう", category: "Job", difficulty: 2 },
  // スポーツ・趣味
  { word: "ボクシング", kana: "ぼくしんぐ", category: "Sport", difficulty: 2 },
  { word: "テニス", kana: "てにす", category: "Sport", difficulty: 2 },
  { word: "剣道", kana: "けんどう", category: "Sport", difficulty: 2 },
  { word: "フィギュアスケート", kana: "ふぃぎゅあすけーと", category: "Sport", difficulty: 2 },
  { word: "釣り", kana: "つり", category: "Hobby", difficulty: 2 },
  { word: "自撮り", kana: "じどり", category: "Hobby", difficulty: 2 },
  { word: "キャンプ", kana: "きゃんぷ", category: "Hobby", difficulty: 2 },
  { word: "サウナ", kana: "さうな", category: "Hobby", difficulty: 2 },
  { word: "VRゲーム", kana: "ぶいあーるげーむ", category: "Hobby", difficulty: 2 },
  { word: "カラオケ", kana: "からおけ", category: "Hobby", difficulty: 2 },
  // 日常・シチュエーション
  { word: "満員電車", kana: "まんいんでんしゃ", category: "Situation", difficulty: 2 },
  { word: "寝坊した朝", kana: "ねぼう", category: "Situation", difficulty: 2 },
  { word: "熱湯風呂", kana: "ねっとうぶろ", category: "Situation", difficulty: 2 },
  { word: "ジェットコースター", kana: "じぇっとこーすたー", category: "Situation", difficulty: 2 },
  { word: "蚊を叩く", kana: "かをたたく", category: "Action", difficulty: 2 },
  { word: "コンタクトを入れる", kana: "こんたくと", category: "Action", difficulty: 2 },
  { word: "靴紐を結ぶ", kana: "くつひも", category: "Action", difficulty: 2 },
  { word: "重い荷物を持つ", kana: "おもいにもつ", category: "Action", difficulty: 2 },
  { word: "犬の散歩", kana: "いぬのさんぽ", category: "Action", difficulty: 2 },
  { word: "雪合戦", kana: "ゆきがっせん", category: "Action", difficulty: 2 },
  // 有名なもの
  { word: "自由の女神", kana: "じゆうのめがみ", category: "Famous", difficulty: 2 },
  { word: "スパイダーマン", kana: "すぱいだーまん", category: "Famous", difficulty: 2 },
  { word: "マイケルジャクソン", kana: "まいけるじゃくそん", category: "Famous", difficulty: 2 },
  { word: "ゾンビ", kana: "ぞんび", category: "Famous", difficulty: 2 },
  { word: "ドラキュラ", kana: "どらきゅら", category: "Famous", difficulty: 2 },
  { word: "宇宙飛行士", kana: "うちゅうひこうし", category: "Famous", difficulty: 2 },
  { word: "サンタクロース", kana: "さんたくろーす", category: "Famous", difficulty: 2 },
  { word: "ピエロ", kana: "ぴえろ", category: "Famous", difficulty: 2 },
  { word: "カウボーイ", kana: "かうぼーい", category: "Famous", difficulty: 2 },
  { word: "メイド", kana: "めいど", category: "Famous", difficulty: 2 },

  // --- LEVEL 3: HARD (30問) ---
  // 感情・ドラマ
  { word: "プロポーズ", kana: "ぷろぽーず", category: "Emotion", difficulty: 3 },
  { word: "宝くじが当たった", kana: "たからくじ", category: "Emotion", difficulty: 3 },
  { word: "失恋", kana: "しつれん", category: "Emotion", difficulty: 3 },
  { word: "ホラー映画鑑賞", kana: "ほらーえいが", category: "Emotion", difficulty: 3 },
  { word: "トイレを我慢", kana: "といれがまん", category: "Emotion", difficulty: 3 },
  { word: "激辛カレー", kana: "げきからかれー", category: "Emotion", difficulty: 3 },
  { word: "足の小指をぶつけた", kana: "あしのこゆび", category: "Pain", difficulty: 3 },
  { word: "氷の上で滑る", kana: "すべる", category: "Panic", difficulty: 3 },
  { word: "強風に向かう", kana: "きょうふう", category: "Action", difficulty: 3 },
  { word: "記者会見で謝罪", kana: "しゃざい", category: "Action", difficulty: 3 },
  // カオス・ムチャブリ
  { word: "透明人間と戦う", kana: "とうめいにんげん", category: "Chaos", difficulty: 3 },
  { word: "宇宙人に誘拐される", kana: "うちゅうじん", category: "Chaos", difficulty: 3 },
  { word: "魔法使いの失敗", kana: "まほうつかい", category: "Chaos", difficulty: 3 },
  { word: "操り人形", kana: "あやつりにんぎょう", category: "Chaos", difficulty: 3 },
  { word: "ゴリラの求愛ダンス", kana: "ごりら", category: "Chaos", difficulty: 3 },
  { word: "誰かに憑依された", kana: "ひょうい", category: "Chaos", difficulty: 3 },
  { word: "PCがフリーズした時", kana: "ぱそこん", category: "Chaos", difficulty: 3 },
  { word: "飛んでるG(虫)を発見", kana: "ごきぶり", category: "Chaos", difficulty: 3 },
  { word: "ムーンウォーク", kana: "むーんうぉーく", category: "Skill", difficulty: 3 },
  { word: "パントマイム", kana: "ぱんとまいむ", category: "Skill", difficulty: 3 },
  { word: "銅像のフリ", kana: "どうぞう", category: "Skill", difficulty: 3 },
  { word: "酔っ払い", kana: "よっぱらい", category: "Role", difficulty: 3 },
  { word: "赤ちゃん", kana: "あかちゃん", category: "Role", difficulty: 3 },
  { word: "おじいちゃん", kana: "おじいちゃん", category: "Role", difficulty: 3 },
  { word: "熱血教師", kana: "ねっけつきょうし", category: "Role", difficulty: 3 },
  { word: "選挙演説", kana: "せんきょ", category: "Role", difficulty: 3 },
  { word: "オペラ歌手", kana: "おぺらかしゅ", category: "Role", difficulty: 3 },
  { word: "腹話術", kana: "ふくわじゅつ", category: "Skill", difficulty: 3 },
  { word: "手品失敗", kana: "てじなしっぱい", category: "Chaos", difficulty: 3 },
  { word: "誰かと思ったら鏡だった", kana: "かがみ", category: "Chaos", difficulty: 3 },
];

const GAME_DURATION = 60; // 60秒
const COOLDOWN_MS = 1500; // 1.5秒

export default function GestureGame() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Game State
  const [gamePhase, setGamePhase] = useState<GamePhase>("IDLE");
  const [poseState, setPoseState] = useState<PoseState>("WAITING");
  const [difficulty, setDifficulty] = useState<GameDifficulty>(2);
  const [selectedDuration, setSelectedDuration] = useState<GameDuration>(60);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [startCount, setStartCount] = useState<number>(3); // カウントダウン用
  const [feedback, setFeedback] = useState<"CORRECT" | "SKIP" | "START!" | "READY" | null>(null);
  
  // System State
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [holdingPose, setHoldingPose] = useState<PoseState>("WAITING");

  // Refs for State (Stale Closure対策)
  const gamePhaseRef = useRef<GamePhase>("IDLE");
  const isProcessingRef = useRef<boolean>(false);
  // isStartupGuardRef は COUNTDOWN フェーズに置き換えるため削除
  const needsResetRef = useRef<boolean>(false); // 連続判定防止用のリセットフラグ
  const forcedCooldownEndTimeRef = useRef<number>(0); // 強制クールダウン終了時刻

  // Refs for MediaPipe
  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const requestRef = useRef<number | null>(null);
  const lastStateRef = useRef<PoseState>("WAITING"); 
  const debounceCountRef = useRef(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastKeywordRef = useRef<string>("");
  
  // Refs for Velocity & Hold
  const prevLeftWristRef = useRef<NormalizedLandmark | null>(null);
  const prevRightWristRef = useRef<NormalizedLandmark | null>(null);
  const holdProgressRef = useRef<number>(0);
  const holdingPoseRef = useRef<PoseState>("WAITING");

  // State同期用Effect
  useEffect(() => {
    gamePhaseRef.current = gamePhase;
  }, [gamePhase]);

  // 音響効果 (Web Audio API - Singleton)
  const audioContextRef = useRef<AudioContext | null>(null);

  // 初期化と破棄
  useEffect(() => {
    // クリーンアップ関数
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    };
  }, []);

  const playSound = useCallback((type: "SUCCESS" | "SKIP" | "START" | "FINISHED" | "COUNTDOWN" | "GO") => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
    const ctx = audioContextRef.current;
    
    // サスペンド状態なら再開
    if (ctx.state === "suspended") {
      ctx.resume().catch(e => console.error("Audio resume failed:", e));
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === "SUCCESS") {
      // ... (既存コード) ...
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now); // A5
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.1); // A6
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === "SKIP") {
      // ... (既存コード) ...
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.1);
      
      osc.start(now);
      osc.stop(now + 0.1);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(150, now + 0.15);
      gain2.gain.setValueAtTime(0.3, now + 0.15);
      gain2.gain.linearRampToValueAtTime(0.01, now + 0.25);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.25);
    } else if (type === "START") {
      // ... (既存コード) ...
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === "FINISHED") {
      // ... (既存コード) ...
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C Major
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.2, now + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 1.5);
        o.start(now + i * 0.1);
        o.stop(now + i * 0.1 + 1.5);
      });
    } else if (type === "COUNTDOWN") {
      // カウントダウン音 (短く鋭い音)
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "GO") {
      // GO!音 (高く響く音)
      osc.type = "square";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.6);
    }
  }, []);

  const playSuccessSound = useCallback(() => playSound("SUCCESS"), [playSound]);
  const playSkipSound = useCallback(() => playSound("SKIP"), [playSound]);

  const nextKeyword = useCallback(() => {
    let filteredQuestions = QUESTIONS;
    
    // 難易度によるフィルタリング
    if (difficulty === 0) {
        // MIX: 全てのお題
        filteredQuestions = QUESTIONS;
    } else {
        // 特定の難易度のみ
        filteredQuestions = QUESTIONS.filter(q => q.difficulty === difficulty);
    }

    let newQuestion;
    do {
      const randomIndex = Math.floor(Math.random() * filteredQuestions.length);
      newQuestion = filteredQuestions[randomIndex];
    } while (newQuestion.word === lastKeywordRef.current && filteredQuestions.length > 1);
    
    lastKeywordRef.current = newQuestion.word;
    setCurrentQuestion(newQuestion);
  }, [difficulty]);
  // ゲームロジック: ゲーム開始
  const startGame = useCallback(() => {
    // 1. ステートの完全リセット
    setScore(0);
    setFeedback(null);
    setTimeLeft(selectedDuration);
    setGamePhase("COUNTDOWN"); // PLAYINGではなくCOUNTDOWNへ
    setStartCount(3); // カウントダウン初期値
    setPoseState("WAITING");
    setHoldProgress(0); 
    setHoldingPose("WAITING");

    // Refsもリセット
    holdProgressRef.current = 0;
    holdingPoseRef.current = "WAITING";
    needsResetRef.current = false;
    
    // 起動準備中ガードなどは不要になったため削除（COUNTDOWNフェーズがその役割を果たす）
    
    // カウントダウン開始
    playSound("COUNTDOWN");
    const countInterval = setInterval(() => {
      setStartCount((prev) => {
        if (prev <= 1) {
          clearInterval(countInterval);
          playSound("GO");
          setGamePhase("PLAYING");
          nextKeyword();
          
          return 0;
        }
        playSound("COUNTDOWN");
        return prev - 1;
      });
    }, 1000);

  }, [nextKeyword, playSound, selectedDuration]);

  // タイマー制御 (PLAYING時のみ減算)
  useEffect(() => {
    if (gamePhase === "PLAYING") {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setGamePhase("FINISHED");
            playSound("FINISHED");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gamePhase, playSound]);

  // ゲームロジック: リセット
  const resetGame = useCallback(() => {
    setGamePhase("IDLE");
    setScore(0);
    setTimeLeft(GAME_DURATION);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  // ジェスチャー変更検知トリガー
  useEffect(() => {
    if (poseState === "WAITING") return;
    if (isProcessingRef.current) return; // ロック中は無視
    // isStartupGuardRef は削除済み

    const currentPhase = gamePhaseRef.current;

    // ゲーム開始処理などはsetTimeoutでラップしてレンダリングブロックを回避
    const handleAction = () => {
      // IDLE -> PLAYING
      if (currentPhase === "IDLE" && poseState === "MARU") {
        playSound("START");
        startGame();
        // ここでの isProcessingRef 操作は startGame 内に移動したため削除
        return;
      }

      // PLAYING中の判定
      if (currentPhase === "PLAYING") {
        const isMaru = poseState === "MARU";
        const isBatsu = poseState === "BATSU";

        if (isMaru || isBatsu) {
          console.log(isMaru ? "✅ CORRECT TRIGGERED" : "🚫 SKIP TRIGGERED");
          
          // ロック開始
          isProcessingRef.current = true;
          needsResetRef.current = true; // アクション発火後はリセット待機モードへ
          forcedCooldownEndTimeRef.current = Date.now() + 1500; // 1.5秒間の強制クールダウン
          
          // 1. 【幕引き】フィードバックを表示（これで現在のお題が隠れる）
          setFeedback(isMaru ? "CORRECT" : "SKIP");
          if (isMaru) playSuccessSound();
          else playSkipSound();

          // 2. 【早着替え】ユーザーがフィードバックを見ている間にデータ更新
          // 400ms待機
          setTimeout(() => {
            if (isMaru) setScore(s => s + 1);
            nextKeyword(); // 裏でこっそり変更
            
            // 重要：お題表示を一時的に隠す処理はレンダリング側で制御
            // ここではデータ更新のみ

            // 3. 【幕開け】データ更新完了後、フィードバック解除
            // さらに600ms待機 (計1000ms)
            setTimeout(() => {
              setFeedback(null); // 新しいお題が表示される
              isProcessingRef.current = false;
              
              setPoseState("WAITING");
              lastStateRef.current = "WAITING";
              debounceCountRef.current = 0;
            }, 600);
          }, 400);
        }
      }

      // FINISHED -> IDLE
      if (currentPhase === "FINISHED" && poseState === "MARU") {
        resetGame();
        isProcessingRef.current = true;
        setTimeout(() => { isProcessingRef.current = false; }, COOLDOWN_MS);
      }
    };

    handleAction();

  }, [poseState, startGame, nextKeyword, resetGame, playSound, playSuccessSound, playSkipSound]);

  // 距離計算ヘルパー
  const getDistance = (p1: NormalizedLandmark, p2: NormalizedLandmark) => {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  };

  // ジェスチャー判定ロジック
  const detectGesture = useCallback((landmarks: NormalizedLandmark[]) => {
    // 処理中は判定をスキップ (ロック)
    if (isProcessingRef.current) return "WAITING";
    // COUNTDOWN中も判定スキップ
    if (gamePhaseRef.current === "COUNTDOWN") return "WAITING";
    
    // 強制クールダウン中 (時間ロック)
    if (Date.now() < forcedCooldownEndTimeRef.current) {
        holdProgressRef.current = 0;
        setHoldProgress(0);
        return "WAITING";
    }

    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftElbow = landmarks[13];
    const rightElbow = landmarks[14];
    const leftWrist = landmarks[15];
    const rightWrist = landmarks[16];
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const nose = landmarks[0]; // 鼻の座標を取得

    if (!leftShoulder || !rightShoulder || !leftElbow || !rightElbow || !leftWrist || !rightWrist || !nose) return;

    let currentState: PoseState = "WAITING";

    const shoulderDist = getDistance(leftShoulder, rightShoulder);
    const elbowDist = getDistance(leftElbow, rightElbow);
    const wristDist = getDistance(leftWrist, rightWrist);

    // クロス判定
    const leftWristToRightShoulder = getDistance(leftWrist, rightShoulder);
    const leftWristToLeftShoulder = getDistance(leftWrist, leftShoulder);
    const rightWristToLeftShoulder = getDistance(rightWrist, leftShoulder);
    const rightWristToRightShoulder = getDistance(rightWrist, rightShoulder);
    const isDistanceCrossed = (leftWristToRightShoulder < leftWristToLeftShoulder) || (rightWristToLeftShoulder < rightWristToRightShoulder);
    const isXCoordCrossed = leftWrist.x < rightWrist.x;
    const isCrossed = isDistanceCrossed || isXCoordCrossed;

    // 基本条件
    const isHandsUp = leftWrist.y < leftShoulder.y && rightWrist.y < rightShoulder.y;
    const hipY = (leftHip && rightHip) ? (leftHip.y + rightHip.y) / 2 : (leftShoulder.y + 0.5); 
    const isHandsAboveHip = leftWrist.y < hipY && rightWrist.y < hipY;

    // BATSU判定の追加条件: 腕組み誤検知防止
    const wristsAboveElbows = (leftWrist.y < leftElbow.y - 0.05) && (rightWrist.y < rightElbow.y - 0.05);
    const wristsClose = wristDist < 0.3;
    
    // MARU聖域 (High Zone Protection)の調整: 
    // 「手首が非常に近く、かつ頭より高い」場合のみBATSUを弾く (MARUとの競合防止)
    // 単に高い位置でのクロスは許容する
    const isHandsVeryCloseHigh = (leftWrist.y < nose.y && rightWrist.y < nose.y) && (wristDist < 0.2);

    // 判定ロジック
    if (isCrossed && isHandsAboveHip && wristsAboveElbows && wristsClose && !isHandsVeryCloseHigh) {
      currentState = "BATSU";
    } else if (isHandsUp) {
       // Lazy Maru: 判定緩和
       const isHandsClose = wristDist < 0.4; // 0.35 -> 0.4 (さらに緩和)
       // 肘が開いているか、あるいは手首が十分高い位置にあればOKとする
       const isElbowsOpen = elbowDist > shoulderDist * 0.8; 
       
       if (isHandsClose && isElbowsOpen) {
          currentState = "MARU";
       }
    }

    // --- Velocity Check (静止検知) ---
    let velocity = 0;
    if (prevLeftWristRef.current && prevRightWristRef.current) {
      const leftMove = getDistance(prevLeftWristRef.current, leftWrist);
      const rightMove = getDistance(prevRightWristRef.current, rightWrist);
      velocity = Math.max(leftMove, rightMove);
    }
    // Update refs
    prevLeftWristRef.current = leftWrist;
    prevRightWristRef.current = rightWrist;

    // 動きが速すぎる場合は判定を無効化 (閾値緩和 0.05 -> 0.15)
    if (velocity > 0.15) {
      currentState = "WAITING";
    }

    // --- Reset Lock Check (リリース必須) ---
    // アクション後、ユーザーが一度ポーズを崩すまでチャージを許可しない
    if (needsResetRef.current) {
        // 条件緩和: 「ジェスチャー判定条件を満たしていない」ならリセットとみなす
        // (完全に手を下ろさなくても、マル/バツの形が崩れればOK)
        if (currentState === "WAITING") {
            needsResetRef.current = false;
        } else {
            // まだポーズ維持中なので強制リセットしてリターン
            holdProgressRef.current = 0;
            setHoldProgress(0);
            return "WAITING";
        }
    }

    // --- Hold Timer (チャージ判定) ---
    if (currentState !== "WAITING" && currentState === holdingPoseRef.current) {
      // 形状が維持されており、かつ静止していればチャージ
      holdProgressRef.current = Math.min(100, holdProgressRef.current + 3); // 約0.6秒で満タン (高速化)
    } else {
      // 条件不一致でリセット (即0ではなく減衰させる)
      holdProgressRef.current = Math.max(0, holdProgressRef.current - 10);
      
      // 完全にリセットされたらポーズもリセット
      if (holdProgressRef.current === 0) {
        holdingPoseRef.current = currentState;
      }
    }

    // UI用State更新
    setHoldProgress(holdProgressRef.current);
    setHoldingPose(holdingPoseRef.current);

    // デバッグ情報更新
    setDebugInfo({
      elbowDist,
      shoulderDist,
      wristDist,
      isCrossed,
      isElbowsOpen: elbowDist > shoulderDist,
      leftWristY: leftWrist.y,
      velocity,
      holdProgress: holdProgressRef.current,
      isProcessing: isProcessingRef.current,
      rawPoseState: currentState
    });

    // 満タンになったらアクション発火
    if (holdProgressRef.current >= 100) {
      setPoseState(prev => {
         if (prev !== currentState) return currentState;
         return prev;
      });
      // トリガー後はリセットせず、isProcessingロックに任せる
    }
    
    return currentState;
  }, []);

  // Webカメラ予測ループ用のRef
  const predictWebcamRef = useRef<() => void>(null);

  const predictWebcam = useCallback(() => {
    const video = videoRef.current;
    const poseLandmarker = poseLandmarkerRef.current;

    // COUNTDOWN中はAI推論をスキップして負荷を下げる（映像は動かし続ける）
    if (gamePhaseRef.current === "COUNTDOWN") {
        if (canvasRef.current) {
            const ctx = canvasRef.current.getContext("2d");
            if (ctx) {
                ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            }
        }
        if (predictWebcamRef.current) {
            requestRef.current = requestAnimationFrame(predictWebcamRef.current);
        }
        return;
    }

    // PAUSED中もAI推論をスキップ (描画は更新しない＝フリーズ)
    if (gamePhaseRef.current === "PAUSED") {
        if (predictWebcamRef.current) {
            requestRef.current = requestAnimationFrame(predictWebcamRef.current);
        }
        return;
    }

    if (!video || !poseLandmarker) {
       if (predictWebcamRef.current) {
          requestRef.current = requestAnimationFrame(predictWebcamRef.current);
       }
       return;
    }

    const startTimeMs = performance.now();

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      const canvas = canvasRef.current;
      if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const results: PoseLandmarkerResult = poseLandmarker.detectForVideo(video, startTimeMs);
      
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.save();
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const drawingUtils = new DrawingUtils(ctx);

          if (results.landmarks) {
            for (const landmarks of results.landmarks) {
              const currentRawState = detectGesture(landmarks);
              
              const connectorColor = currentRawState === "BATSU" ? "#ff5470" : "#00ebc7";
              const landmarkColor = currentRawState === "BATSU" ? "#ff0000" : "#ff5470";

              drawingUtils.drawConnectors(
                landmarks,
                PoseLandmarker.POSE_CONNECTIONS,
                { color: connectorColor, lineWidth: 4 }
              );
              drawingUtils.drawLandmarks(landmarks, {
                color: landmarkColor, 
                lineWidth: 2,
                radius: 4,
              });
            }
          }
          ctx.restore();
        }
      }
    }
    
    if (predictWebcamRef.current) {
        requestRef.current = requestAnimationFrame(predictWebcamRef.current);
    }
  }, [detectGesture]);

  // Refに最新の関数を格納
  useEffect(() => {
    predictWebcamRef.current = predictWebcam;
  }, [predictWebcam]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const initMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        if (!isMounted) return;
        const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        if (!isMounted) return;
        poseLandmarkerRef.current = poseLandmarker;
        setIsModelLoaded(true);
        startCamera();
      } catch (error) {
        console.error("Error initializing MediaPipe:", error);
      }
    };
    initMediaPipe();

    return () => {
      isMounted = false;
      if (poseLandmarkerRef.current) poseLandmarkerRef.current.close();
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      
      const videoElement = videoRef.current;
      if (videoElement && videoElement.srcObject) {
        const stream = videoElement.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [startCamera]);

  const handleVideoLoad = () => {
    // 初回のループ開始
    if (predictWebcamRef.current) {
        predictWebcamRef.current();
    }
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden flex items-center justify-center">
      {/* メインコンテンツラッパー */}
      <div className="relative w-full max-w-[1280px] aspect-video">
        <video
          ref={videoRef}
          className="absolute top-0 left-0 w-full h-full object-cover transform scale-x-[-1] z-0"
          autoPlay
          playsInline
          onLoadedData={handleVideoLoad}
        ></video>
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0 w-full h-full object-cover transform scale-x-[-1] z-0"
        ></canvas>
        {/* チャージゲージ (Center) */}
        {holdProgress > 0 && holdingPose !== "WAITING" && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none">
             <div className="relative w-32 h-32 flex items-center justify-center">
                {/* 背景サークル */}
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="8"
                    fill="none"
                  />
                  {/* 進行バー */}
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke={holdingPose === "MARU" ? "var(--color-primary)" : "var(--color-accent)"}
                    strokeWidth="8"
                    strokeDasharray={2 * Math.PI * 56}
                    strokeDashoffset={2 * Math.PI * 56 * (1 - holdProgress / 100)}
                    strokeLinecap="round"
                    fill="none"
                    className="transition-all duration-75 ease-linear"
                  />
                </svg>
                <div className={`absolute text-2xl font-black ${holdingPose === "MARU" ? "text-[var(--color-primary)]" : "text-[var(--color-accent)]"}`}>
                  {Math.round(holdProgress)}%
                </div>
             </div>
          </div>
        )}

        {/* 画面全体のフィードバックフラッシュ */}
        {feedback === "CORRECT" && (
          <div className="absolute inset-0 bg-green-500/40 animate-pulse z-20 pointer-events-none" />
        )}
        {feedback === "SKIP" && (
          <div className="absolute inset-0 bg-red-500/40 animate-pulse z-20 pointer-events-none" />
        )}
        {feedback === "START!" && (
          <div className="absolute inset-0 bg-blue-500/40 animate-pulse z-20 pointer-events-none" />
        )}
        {feedback === "READY" && (
          <div className="absolute inset-0 bg-blue-500/40 animate-pulse z-20 pointer-events-none" />
        )}

        {/* カウントダウン表示 */}
        {gamePhase === "COUNTDOWN" && (
          <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className={`text-[20rem] font-black animate-ping ${
              startCount === 0 ? "text-[var(--color-accent)]" : "text-white"
            }`}>
              {startCount === 0 ? "GO!" : startCount}
            </div>
          </div>
        )}

        {/* UIオーバーレイ */}
        <div className="absolute inset-0 z-30 pointer-events-none">
            {/* デバッグ情報 (左上に配置) */},old_string:            {debugInfo && (
              <div className="absolute top-4 left-4 p-4 bg-black/70 text-white text-xs font-mono rounded pointer-events-none border border-white/20">
                <h3 className="font-bold mb-2 text-[var(--color-primary)]">DEBUG MONITOR</h3>
                <div>Status: <span className={
                  debugInfo.rawPoseState === "MARU" ? "text-green-400 font-bold" :
                  debugInfo.rawPoseState === "BATSU" ? "text-red-400 font-bold" : "text-white"
                }>{debugInfo.rawPoseState}</span></div>
                <div>isCrossed: <span className={debugInfo.isCrossed ? "text-red-400" : "text-gray-400"}>{debugInfo.isCrossed ? "TRUE" : "FALSE"}</span></div>
                <div>Wrist Y: {debugInfo.leftWristY.toFixed(3)}</div>
                <div>Processing: <span className={debugInfo.isProcessing ? "text-yellow-400" : "text-gray-400"}>{debugInfo.isProcessing ? "BUSY" : "READY"}</span></div>
              </div>
            )}

            {/* ゲームフェーズごとの表示 */}
            
            {/* 1. ローディング中 */}
            {!isModelLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                <div className="text-[var(--color-primary)] text-3xl font-bold animate-pulse">
                  Loading AI Model...
                </div>
              </div>
            )}

            {/* 2. アイドル画面（スタート待ち） */}
            {isModelLoaded && gamePhase === "IDLE" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-black via-[#1b2d45] to-black text-white">
                <h1 className="text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-secondary)] mb-4 tracking-tighter drop-shadow-2xl">
                  AI CHARADES
                </h1>
                <div className="text-2xl font-bold text-white/70 mb-12 tracking-[0.5em]">
                  ジェスチャーゲーム
                </div>
                
                <div className="relative group mb-4">
                  <div className="absolute -inset-1 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-secondary)] rounded-2xl blur opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-tilt"></div>
                  <div className="relative px-12 py-8 bg-black rounded-2xl border border-white/10 flex flex-col items-center">
                    <span className="text-6xl mb-4 animate-bounce">🙆‍♂️</span>
                    <p className="text-2xl font-bold text-white">
                      マルを作ってスタート
                    </p>
                  </div>
                </div>

                {/* 難易度選択ボタン */}
                <div className="flex gap-4 justify-center z-50 pointer-events-auto mb-4 flex-wrap max-w-2xl">
                    <button
                        onClick={() => { setDifficulty(1); playSound("START"); }}
                        className={`px-6 py-3 rounded-full font-bold text-xl transition-all border-2 cursor-pointer ${
                            difficulty === 1
                                ? "bg-[var(--color-secondary)] text-black border-white scale-110 shadow-[0_0_15px_rgba(253,226,79,0.5)]"
                                : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                        }`}
                    >
                        🐣 やさしい
                    </button>
                    <button
                        onClick={() => { setDifficulty(2); playSound("START"); }}
                        className={`px-6 py-3 rounded-full font-bold text-xl transition-all border-2 cursor-pointer ${
                            difficulty === 2
                                ? "bg-[var(--color-primary)] text-black border-white scale-110 shadow-[0_0_15px_rgba(0,235,199,0.5)]"
                                : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                        }`}
                    >
                        😃 ふつう
                    </button>
                    <button
                        onClick={() => { setDifficulty(3); playSound("START"); }}
                        className={`px-6 py-3 rounded-full font-bold text-xl transition-all border-2 cursor-pointer ${
                            difficulty === 3
                                ? "bg-[var(--color-accent)] text-white border-white scale-110 shadow-[0_0_15px_rgba(255,84,112,0.5)]"
                                : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                        }`}
                    >
                        🔥 むずかしい
                    </button>
                    <button
                        onClick={() => { setDifficulty(0); playSound("START"); }}
                        className={`px-6 py-3 rounded-full font-bold text-xl transition-all border-2 cursor-pointer ${
                            difficulty === 0
                                ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white border-white scale-110 shadow-[0_0_15px_rgba(168,85,247,0.5)]"
                                : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                        }`}
                    >
                        🎲 ミックス
                    </button>
                </div>

                {/* プレイ時間選択ボタン */}
                <div className="flex flex-col items-center gap-2 z-50 pointer-events-auto">
                    <div className="text-white/50 text-sm font-bold tracking-widest bg-black/50 px-4 py-1 rounded-full border border-white/10">⏱️ プレイ時間</div>
                    <div className="flex gap-4">
                        <button
                            onClick={() => { setSelectedDuration(30); playSound("START"); }}
                            className={`px-4 py-2 rounded-full font-bold text-lg transition-all border cursor-pointer ${
                                selectedDuration === 30
                                    ? "bg-white text-black border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                                    : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                            }`}
                        >
                            ⚡️ 30秒
                        </button>
                        <button
                            onClick={() => { setSelectedDuration(60); playSound("START"); }}
                            className={`px-4 py-2 rounded-full font-bold text-lg transition-all border cursor-pointer ${
                                selectedDuration === 60
                                    ? "bg-white text-black border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                                    : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                            }`}
                        >
                            ⏱️ 60秒
                        </button>
                        <button
                            onClick={() => { setSelectedDuration(90); playSound("START"); }}
                            className={`px-4 py-2 rounded-full font-bold text-lg transition-all border cursor-pointer ${
                                selectedDuration === 90
                                    ? "bg-white text-black border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                                    : "bg-black/40 text-white/50 border-white/30 hover:border-white/80 hover:text-white"
                            }`}
                        >
                            🐢 90秒
                        </button>
                    </div>
                </div>

                {poseState === "MARU" && (
                  <div className="absolute bottom-20 text-[var(--color-primary)] text-4xl font-black animate-ping">
                    READY...
                  </div>
                )}
              </div>
            )}

            {/* 3. ゲームプレイ中 */}
            {gamePhase === "PLAYING" && (
              <div className="w-full h-full flex flex-col justify-between p-8">
                {/* ポーズボタン (右上) */}
                <button
                    onClick={() => setGamePhase("PAUSED")}
                    className="absolute top-8 right-8 z-50 p-3 bg-white/20 hover:bg-white/40 rounded-full backdrop-blur-md transition-all cursor-pointer border border-white/30 pointer-events-auto"
                    aria-label="Pause Game"
                >
                    <span className="text-2xl">⏸️</span>
                </button>

                {/* ヘッダー情報 */}                <div className="flex justify-between items-start">
                  <div className="flex flex-col gap-2">
                    <div className="text-xl font-bold text-white/80">SCORE</div>
                    <div className="text-6xl font-black text-[var(--color-secondary)] drop-shadow-md">
                      {score}
                    </div>
                  </div>
                  
                  {/* タイマーバー */}
                  <div className="flex-1 mx-12 mt-4">
                    <div className="w-full h-6 bg-gray-700/50 rounded-full overflow-hidden border border-white/20 relative">
                      {/* ストライプ背景 (装飾) */}
                      <div className="absolute inset-0 opacity-20 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.5)_25%,rgba(255,255,255,0.5)_50%,transparent_50%,transparent_75%,rgba(255,255,255,0.5)_75%,rgba(255,255,255,0.5)_100%)] bg-[length:20px_20px] animate-[pulse_2s_linear_infinite]"></div>
                      
                      <div 
                        className={`h-full transition-all duration-1000 ease-linear shadow-[0_0_15px_rgba(255,255,255,0.5)] ${
                          timeLeft < 10 ? 'bg-red-500' : 
                          timeLeft < selectedDuration * 0.5 ? 'bg-yellow-400' : 'bg-[var(--color-primary)]'
                        }`}
                        style={{ width: `${(timeLeft / selectedDuration) * 100}%` }}
                      />
                    </div>
                    <div className="flex justify-end mt-1">
                        <span className={`font-mono font-bold text-xl ${
                            timeLeft < 10 ? "text-red-500 animate-ping" : "text-white"
                        }`}>
                            {timeLeft}s
                        </span>
                    </div>
                  </div>
                </div>

                {/* メインお題表示 */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className={`transition-all duration-300 transform flex flex-col items-center ${feedback ? 'scale-110 opacity-0' : 'scale-100 opacity-100'}`}>
                    {/* カテゴリラベル */}
                    {currentQuestion && (
                        <div className={`text-2xl font-black mb-4 px-4 py-1 rounded-full border-2 tracking-widest ${
                            currentQuestion.category === "BASIC" ? "text-blue-400 border-blue-400" :
                            currentQuestion.category === "ACTION" ? "text-yellow-400 border-yellow-400" :
                            currentQuestion.category === "EMOTION" ? "text-pink-400 border-pink-400" :
                            "text-purple-400 border-purple-400"
                        }`}>
                            {currentQuestion.category} - Lv.{currentQuestion.difficulty}
                        </div>
                    )}
                    
                    {/* お題テキスト */}
                    <div className="relative px-8 py-4">
                        <div className="absolute inset-0 bg-black/40 blur-xl rounded-full transform scale-110"></div>
                        <h2 className="relative text-8xl font-black text-white drop-shadow-[0_5px_5px_rgba(0,0,0,0.8)] stroke-black text-center leading-tight z-10"
                            style={{ WebkitTextStroke: '3px black', paintOrder: 'stroke fill' }}>
                        {difficulty === 1 ? currentQuestion?.kana : currentQuestion?.word}
                        </h2>
                    </div>
                  </div>
                </div>

                {/* フッター操作ガイド */}
                <div className="flex justify-between items-end pb-8">
                   <div className="flex items-center gap-4">
                      <div className="bg-black/50 p-4 rounded-xl border-2 border-[var(--color-primary)]">
                        <span className="text-2xl">🙆‍♂️</span>
                        <span className="text-white font-bold ml-2">正解！</span>
                      </div>
                      <div className="bg-black/50 p-4 rounded-xl border-2 border-[var(--color-accent)]">
                        <span className="text-2xl">🙅‍♂️</span>
                        <span className="text-white font-bold ml-2">パス</span>
                      </div>
                   </div>
                   
                   {/* 判定フィードバックテキスト */}
                   {feedback && (
                     <div className={`text-6xl font-black tracking-widest animate-bounce ${
                        feedback === "CORRECT" ? "text-[var(--color-primary)]" : 
                        feedback === "SKIP" ? "text-[var(--color-accent)]" : "text-white"
                     }`}>
                        {feedback === "CORRECT" ? "NICE!!" : 
                         feedback === "SKIP" ? "SKIP..." : 
                         feedback === "READY" ? "GET READY..." : "START!"}
                     </div>
                   )}
                </div>
              </div>
            )}

            {/* 5. ポーズ画面 */}
            {gamePhase === "PAUSED" && (
                <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-black/60 backdrop-blur-md pointer-events-auto">
                    <div className="text-6xl font-black text-white mb-12 tracking-[0.2em] animate-pulse drop-shadow-lg">
                        PAUSED
                    </div>
                    <div className="flex gap-12">
                        <button
                            onClick={() => {
                                setGamePhase("PLAYING");
                                playSound("START"); // 再開音
                            }}
                            className="flex flex-col items-center gap-4 group cursor-pointer"
                        >
                            <div className="w-24 h-24 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-5xl shadow-[0_0_20px_rgba(0,235,199,0.5)] transition-transform group-hover:scale-110 group-hover:rotate-12">
                                ▶️
                            </div>
                            <span className="text-white font-bold text-xl tracking-widest bg-black/50 px-4 py-1 rounded-full">RESUME</span>
                        </button>
                        <button
                            onClick={() => {
                                resetGame();
                                playSound("START"); // 戻る音
                            }}
                            className="flex flex-col items-center gap-4 group cursor-pointer"
                        >
                            <div className="w-24 h-24 rounded-full bg-[var(--color-accent)] flex items-center justify-center text-5xl shadow-[0_0_20px_rgba(255,84,112,0.5)] transition-transform group-hover:scale-110 group-hover:-rotate-12">
                                🏠
                            </div>
                            <span className="text-white font-bold text-xl tracking-widest bg-black/50 px-4 py-1 rounded-full">TITLE</span>
                        </button>
                    </div>
                </div>
            )}

            {/* 4. 結果画面 */}
            {gamePhase === "FINISHED" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl">
                <div className="text-4xl font-bold text-[var(--color-secondary)] mb-2 animate-bounce">
                  TIME UP!
                </div>
                
                <div className="flex flex-col items-center mb-12">
                  <div className="text-white/60 text-2xl tracking-widest mb-4">TOTAL SCORE</div>
                  <div className="text-[12rem] font-black text-white leading-none drop-shadow-[0_0_30px_rgba(0,235,199,0.5)]">
                    {score}
                  </div>
                  <div className="mt-4 px-8 py-2 bg-white/10 rounded-full text-2xl font-bold text-[var(--color-primary)]">
                    {score >= 20 ? "🏆 ハリウッド級" : 
                     score >= 10 ? "🎬 プロの役者" : 
                     score >= 5 ? "🎭 見習い役者" : "🥚 たまご級"}
                  </div>
                </div>
                
                <div className="flex flex-col items-center gap-4 animate-pulse relative z-50 pointer-events-auto">
                  <span className="text-4xl">🙆‍♂️</span>
                  <div className="text-white font-bold text-xl tracking-widest">
                    マルを作ってリトライ
                  </div>
                </div>

                <div className="mt-8 flex flex-col items-center gap-4 relative z-50 pointer-events-auto">
                    <span className="text-sm text-white/50">- または -</span>
                    <button 
                        onClick={() => {
                            resetGame();
                            playSound("START");
                        }}
                        className="px-8 py-3 bg-white/10 hover:bg-white/20 border border-white/30 rounded-full text-white font-bold transition-all hover:scale-105 cursor-pointer backdrop-blur-sm"
                    >
                        🏠 タイトルに戻る（難易度変更）
                    </button>
                </div>
              </div>
            )}
        </div>
      </div>
      
      <div className="absolute bottom-4 text-white/30 text-xs tracking-widest">
        GESTURE CHARADES - POWERED BY MEDIAPIPE
      </div>
    </div>
  );
}

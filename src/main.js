
import Phaser from "phaser";
import "./style.css";

// game settings

const config = {
    type: Phaser.AUTO,
    width: 900,
    height: 500,
    parent: "game",
    backgroundColor: "#0b1117",

    physics: {
        default: "arcade",
        arcade: {
            gravity: { y: 1000 },
            debug: false,
        },
    },

    scale: {
        // fill the whole screen and let the layout adapt on resize
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },

    input: {
        // allow tapping with several fingers on phones
        activePointers: 3,
    },

    scene: {
        preload: preload,
        create: create,
        update: update,
    },
};

// game objects

let player;
let ground;
let zombie;
let cursors;

let obstacles;
let boosts;

let scoreText;
let highScoreText;
let boostText;
let livesText;

let pauseOverlay;
let pauseButton;
let resumeText;
let pauseShade;

let backgroundImage;
let backgroundShade;
let midgroundVisual;
let groundVisual;
let groundEdge;
let fogWisps = [];
let scrollX = 0;

let titleText;
let instructionsText;
let fullscreenButton;
let jumpButton;
let jumpButtonLabel;
let soundButton;

let startShade;
let startOverlay;
let countdownText;

let gameOverShade = null;
let gameOverOverlay = null;

// responsive layout

const GROUND_HEIGHT = 70;
const GROUND_BOTTOM_MARGIN = 25;

let viewWidth = 900;
let viewHeight = 500;
let groundTop = 405;

let speedScale = 1;
let hudScale = 1;
let overlayScale = 1;

let isTouchDevice = false;
let hasTriedAutoFullscreen = false;

// game values

let score = 0;
let highScore = 0;
let runStartHighScore = 0;
let newHighScoreShown = false;
let newHighScoreText = null;

let gameOver = false;
let isPaused = false;
let gameStarted = false;
let isCountingDown = false;
let hudVisible = false;

const countdownSteps = ["3", "2", "1", "GO!"];
const countdownStepTime = 700;
let countdownIndex = 0;
let countdownTimer = 0;

let obstacleTimer = 0;
let boostSpawnTimer = 0;
let nextObstacleDelay = 1500;

let isBoostActive = false;
let boostTimer = 0;

const startingSpeed = 450;
let normalSpeed = startingSpeed;
const maxNormalSpeed = 650;
const speedRampInterval = 4000;
const speedRampAmount = 18;
const minObstacleDelay = 900;
const maxObstacleDelay = 1500;

const boostedSpeed = 700;
const boostDuration = 15000;

const zombieEscapeTime = 50000;

let gameTime = 0;
let zombieBumps = 0;
let zombieEscapeTimer = 0;

// life system
let lives = 3;

let lifeSlowTimer = 0;
let isLifeSlow = false;

const lifeSlowDuration = 3000;
const lifeSlowMultiplier = 0.65;

const highScoreKey = "runBroHighScore";
const soundPreferenceKey = "runBroSoundEnabled";

let soundEnabled = true;
let audioContext = null;
let musicTimer = null;
let musicMaster = null;
let musicStep = 0;

// create the game

const game = new Phaser.Game(config);

// handy while developing: inspect the running game from the browser console
if (import.meta.env.DEV) {
    window.__RUN_BRO__ = game;
}

// load game assets

function preload() {
    this.load.spritesheet("player", "/assets/player-run.png", {
        frameWidth: 543,
        frameHeight: 724,
    });

    this.load.spritesheet("zombie", "/assets/zombie-run.png", {
        frameWidth: 169,
        frameHeight: 184,
        spacing: 0,
        margin: 0,
    });

    this.load.image("forest-background", "/assets/forest-background.png");
    this.load.image("zombie-obstacle", "/assets/spikes.png");
    this.load.image("fallen-log", "/assets/fallen-log.png");
    this.load.image("skull-pile", "/assets/skull-pile.png");
}

// create function
// runs once when the game starts

function create() {

    // reset game values
    score = 0;
    gameOver = false;
    isPaused = false;
    gameStarted = false;
    isCountingDown = false;
    hudVisible = false;

    gameOverShade = null;
    gameOverOverlay = null;

    obstacleTimer = 0;
    boostSpawnTimer = 0;
    nextObstacleDelay = maxObstacleDelay;
    gameTime = 0;
    scrollX = 0;

    zombieBumps = 0;
    zombieEscapeTimer = 0;
    lives = 3;

    isBoostActive = false;
    boostTimer = 0;

    isLifeSlow = false;
    lifeSlowTimer = 0;

    normalSpeed = startingSpeed;
    newHighScoreShown = false;

    // load saved high score
    highScore = Number(localStorage.getItem(highScoreKey)) || 0;
    runStartHighScore = highScore;
    soundEnabled = localStorage.getItem(soundPreferenceKey) !== "off";

    // phones and tablets get bigger touch controls
    isTouchDevice =
        window.matchMedia("(pointer: coarse)").matches ||
        navigator.maxTouchPoints > 0;

    // background

    backgroundImage = this.add.tileSprite(0, 0, 10, 10, "forest-background")
        .setOrigin(0, 0)
        .setDepth(-10);

    backgroundShade = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.18)
        .setDepth(-9);

    ensureMidgroundTexture(this);

    midgroundVisual = this.add.tileSprite(0, 0, 10, 160, "forest-midground")
        .setOrigin(0, 1)
        .setDepth(-8)
        .setAlpha(0.55);

    ground = this.add.rectangle(
        0, 0, 10, GROUND_HEIGHT, 0x1b2418
    );
    ground.setDepth(0).setVisible(false);

    this.physics.add.existing(ground, true);

    ensureGroundTexture(this);

    groundVisual = this.add.tileSprite(0, 0, 10, GROUND_HEIGHT, "forest-ground")
        .setOrigin(0, 0)
        .setDepth(-2);

    groundEdge = this.add.rectangle(
        0, 0, 10, 2, 0x9eb77a, 0.38
    ).setOrigin(0, 0).setDepth(-1.5);

    createFog(this);

    // player

    player = this.physics.add.sprite(
        150, 384, "player"
    );

    player.setScale(0.18);
    player.setDepth(10);

    // adjust collision area
    player.body.setSize(360, 600);
    player.body.setOffset(90, 80);

    player.setCollideWorldBounds(true);

    // running animation
    this.anims.create({
        key: "run",
        frames: this.anims.generateFrameNumbers("player", {
            start: 0,
            end: 3,
        }),
        frameRate: 10,
        repeat: -1,
    });

    player.play("run");

    this.physics.add.collider(player, ground);

    // zombie
    zombie = this.physics.add.sprite(90, 385, "zombie");
    zombie.setScale(0.99);
    zombie.setOrigin(0.5, 1);
    zombie.setVisible(false);
    zombie.setDepth(8);
    zombie.body.setAllowGravity(false);
    zombie.body.setImmovable(true);
    // body is set relative to the frame so scaling keeps it aligned.
    zombie.body.setSize(100, 168);
    zombie.body.setOffset(35, 12);

    this.anims.create({
        key: "zombie-walk",
        frames: this.anims.generateFrameNumbers("zombie", {
            start: 0,
            end: 7,
        }),
        frameRate: 8,
        repeat: -1,
    });

    zombie.play("zombie-walk");

    // groups

    obstacles = this.physics.add.group();
    boosts = this.physics.add.group();

    // detect collisions
    this.physics.add.overlap(
        player, obstacles, hitObstacle, null, this
    );

    this.physics.add.overlap(
        player, boosts, collectBoost, null, this
    );

    // keyboard controls

    cursors = this.input.keyboard.createCursorKeys();

    // mobile controls

    // multi-touch support (jump with one finger, tap pause with another)
    this.input.addPointer(2);

    this.input.on("pointerdown", (pointer, currentlyOver) => {

        // first tap on a phone enters fullscreen (a tap counts as a gesture)
        if (
            isTouchDevice &&
            !hasTriedAutoFullscreen &&
            (!currentlyOver || currentlyOver.length === 0)
        ) {
            hasTriedAutoFullscreen = true;
            enterFullscreen.call(this);
        }

        // taps on buttons are handled by the buttons themselves
        if (currentlyOver && currentlyOver.length > 0) {
            return;
        }

        tryJump();
    });

    // game title

    titleText = this.add.text(0, 0, "RUN BRO", {
        fontSize: "38px",
        color: "#ffffff",
        fontStyle: "bold",
    }).setShadow(2, 2, "#000000", 4);

    // score

    scoreText = this.add.text(0, 0, "Score: 0", {
        fontSize: "18px",
        color: "#ffffff",
    }).setShadow(2, 2, "#000000", 4);

    // high score

    highScoreText = this.add.text(
        0, 0, `Best: ${highScore}`, {
            fontSize: "16px",
            color: "#ffff00",
        }
    ).setShadow(2, 2, "#000000", 4);

    // lives display

    livesText = this.add.text(
        0, 0, "LIVES: ♥ ♥ ♥", {
            fontSize: "18px",
            color: "#A8C77A",
            fontStyle: "bold",
        }
    ).setShadow(2, 2, "#000000", 4);

    // new high score notification

    newHighScoreText = this.add.text(0, 0, "NEW HIGH SCORE!", {
        fontSize: "22px",
        color: "#ffe066",
        fontStyle: "bold",
        backgroundColor: "rgba(11, 17, 23, 0.55)",
        padding: { x: 10, y: 6 },
    }).setOrigin(0.5, 0).setDepth(60).setShadow(2, 2, "#000000", 6).setVisible(false);

    // boost status

    boostText = this.add.text(
        0, 0, "BOOST: READY", {
            fontSize: "18px",
            color: "#ffd60a",
            backgroundColor: "rgba(11, 17, 23, 0.55)",
            padding: { x: 9, y: 4 },
        }
    ).setOrigin(1, 0).setShadow(2, 2, "#000000", 4);

    // pause button

    pauseButton = this.add.text(
        0, 0, "PAUSE", {
            fontSize: "18px",
            color: "#ffffff",
            backgroundColor: "#444444",
            padding: { x: 12, y: 6 },
        }
    ).setOrigin(1, 0);

    pauseButton.setInteractive({ useHandCursor: true });
    pauseButton.setDepth(10);

    // fullscreen button

    fullscreenButton = this.add.text(
        0, 0, "FULL", {
            fontSize: "18px",
            color: "#ffffff",
            backgroundColor: "#444444",
            padding: { x: 12, y: 6 },
        }
    ).setOrigin(1, 0);

    fullscreenButton.setInteractive({ useHandCursor: true });
    fullscreenButton.setDepth(10);

    // ios safari can't fullscreen a canvas, so hide the button there.
    // adding the game to the home screen still launches it fullscreen.
    if (!isFullscreenAvailable()) {
        fullscreenButton.setVisible(false);
    }

    fullscreenButton.on("pointerdown", () => {
        toggleFullscreen.call(this);
    });

    // sound button

    soundButton = this.add.text(
        0, 0, "♪ ON", {
            fontSize: "18px",
            color: "#A8C77A",
            backgroundColor: "#444444",
            padding: { x: 10, y: 6 },
        }
    ).setOrigin(1, 0);

    soundButton.setInteractive({ useHandCursor: true });
    soundButton.setDepth(950);

    soundButton.on("pointerdown", () => {
        toggleSound.call(this);
    });

    // pause screen

    pauseShade = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.55)
        .setOrigin(0, 0)
        .setDepth(998)
        .setVisible(false);

    const pauseBackground = this.add.rectangle(
        0, 0, 400, 220, 0x000000, 0.9
    );

    const pauseTitle = this.add.text(
        0, -50, "GAME PAUSED", {
            fontSize: "30px",
            color: "#ffffff",
            fontStyle: "bold",
        }
    ).setOrigin(0.5);

    resumeText = this.add.text(
        0, 35, "RESUME", {
            fontSize: "24px",
            color: "#A8C77A",
            backgroundColor: "#333333",
            padding: { x: 15, y: 8 },
        }
    ).setOrigin(0.5);

    resumeText.setInteractive({ useHandCursor: true });

    pauseOverlay = this.add.container(0, 0, [
        pauseBackground,
        pauseTitle,
        resumeText,
    ]);

    pauseOverlay.setDepth(999);
    pauseOverlay.setVisible(false);

    // pause button interaction
    pauseButton.on("pointerdown", () => {
        togglePause.call(this);
    });

    // resume button interaction
    resumeText.on("pointerdown", () => {
        togglePause.call(this);
    });

    // esc keyboard shortcut
    this.input.keyboard.on("keydown-ESC", () => {
        togglePause.call(this);
    });

    // instructions

    instructionsText = this.add.text(
        0, 0,
        isTouchDevice ? "TAP TO JUMP" : "SPACE / ↑ TO JUMP",
        {
            fontSize: "16px",
            color: "#ffffff",
        }
    ).setOrigin(0.5, 0).setShadow(2, 2, "#000000", 4);

    // on-screen jump button (touch)

    if (isTouchDevice) {

        jumpButton = this.add.circle(0, 0, 44, 0x0b1117, 0.35)
            .setStrokeStyle(3, 0xa8c77a, 0.85)
            .setDepth(50)
            .setInteractive({ useHandCursor: true });

        jumpButtonLabel = this.add.text(0, 0, "JUMP", {
            fontSize: "16px",
            color: "#ffffff",
            fontStyle: "bold",
        }).setOrigin(0.5).setDepth(51);

        jumpButton.on("pointerdown", () => {
            jumpButton.setScale(0.92);
            tryJump();
        });

        const releaseJumpButton = () => {
            jumpButton.setScale(1);
        };

        jumpButton.on("pointerup", releaseJumpButton);
        jumpButton.on("pointerout", releaseJumpButton);
    }

    // start screen

    startShade = this.add.rectangle(
        0, 0, 10, 10, 0x0b1117, 0.72
    ).setOrigin(0, 0).setDepth(900);

    const startPanel = this.add.rectangle(
        0, 0, 520, 340, 0x263D2B, 0.97
    );

    startPanel.setStrokeStyle(3, 0x647A43);

    const startTitle = this.add.text(0, -125, "RUN BRO", {
        fontSize: "48px",
        color: "#ffffff",
        fontStyle: "bold",
    }).setOrigin(0.5).setShadow(2, 2, "#000000", 6);

    const startDescription = this.add.text(
        0, -68,
        "Outrun the zombie. Jump the spikes.\nGrab the speed boosts and survive.",
        {
            fontSize: "17px",
            color: "#E8F0DA",
            align: "center",
            lineSpacing: 6,
        }
    ).setOrigin(0.5);

    const startInstructions = this.add.text(
        0, -16,
        isTouchDevice ? "TAP TO JUMP" : "SPACE / ↑ TO JUMP",
        {
            fontSize: "15px",
            color: "#A8C77A",
            fontStyle: "bold",
        }
    ).setOrigin(0.5);

    const startBestText = this.add.text(
        0, 14, `Best: ${highScore}`, {
            fontSize: "15px",
            color: "#ffff00",
        }
    ).setOrigin(0.5);

    const playText = this.add.text(
        0, 80, "PLAY", {
            fontSize: "26px",
            color: "#ffffff",
            backgroundColor: "#647A43",
            padding: { x: 30, y: 12 },
            fontStyle: "bold",
        }
    ).setOrigin(0.5);

    playText.setInteractive({ useHandCursor: true });

    playText.on("pointerover", () => playText.setAlpha(0.8));
    playText.on("pointerout", () => playText.setAlpha(1));
    playText.on("pointerdown", () => {
        startGame.call(this);
    });

    startOverlay = this.add.container(0, 0, [
        startPanel,
        startTitle,
        startDescription,
        startInstructions,
        startBestText,
        playText,
    ]);

    startOverlay.setDepth(901);

    // countdown

    countdownText = this.add.text(0, 0, "", {
        fontSize: "96px",
        color: "#A8C77A",
        fontStyle: "bold",
    }).setOrigin(0.5).setDepth(902).setShadow(3, 3, "#000000", 8);

    countdownText.setVisible(false);

    // responsive layout + fullscreen events

    const onResize = (gameSize) => {
        applyLayout.call(this, gameSize.width, gameSize.height);
    };

    const onFullscreenChange = () => {
        updateFullscreenLabel.call(this);
    };

    this.scale.on("resize", onResize);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);

    this.events.once("shutdown", () => {
        this.scale.off("resize", onResize);
        document.removeEventListener("fullscreenchange", onFullscreenChange);
        document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    });

    applyLayout.call(this, this.scale.width, this.scale.height);
    updateFullscreenLabel.call(this);
    updateSoundButton.call(this);
    setHudVisible.call(this, false);
}

// environment textures
// generated in code so the game keeps using
// its existing asset files.

function ensureGroundTexture(scene) {

    if (scene.textures.exists("forest-ground")) {
        return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 128;

    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, 0, 128);

    gradient.addColorStop(0, "#34402a");
    gradient.addColorStop(0.35, "#232d1d");
    gradient.addColorStop(1, "#0d120b");

    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 128);

    // faint strata so the ground keeps a pixel-art feel when stretched.
    context.fillStyle = "rgba(255, 255, 255, 0.035)";

    for (let y = 12; y < 128; y += 22) {
        context.fillRect(0, y, 32, 1);
    }

    scene.textures.addCanvas("forest-ground", canvas);
}

function ensureMidgroundTexture(scene) {

    if (scene.textures.exists("forest-midground")) {
        return;
    }

    const width = 512;
    const height = 160;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);

    // soft distant treeline silhouette (procedural, no external asset needed).
    ctx.fillStyle = "#0f1a12";
    ctx.fillRect(0, 110, width, 50);

    const treeXs = [20, 70, 130, 190, 250, 310, 370, 430, 490];
    treeXs.forEach((x, i) => {
        const h = 55 + (i % 3) * 18;
        const baseY = 125;
        ctx.fillStyle = i % 2 === 0 ? "#132117" : "#0d1811";
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(x + 22, baseY - h);
        ctx.lineTo(x + 44, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(x + 18, baseY - 10, 8, 35);
    });

    // small bushes for depth.
    ctx.fillStyle = "#16261a";
    for (let x = 0; x < width; x += 55) {
        ctx.beginPath();
        ctx.ellipse(x + 20, 128, 34, 16, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    scene.textures.addCanvas("forest-midground", canvas);
}

function ensureFogTexture(scene) {

    if (scene.textures.exists("forest-fog")) {
        return;
    }

    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(
        size / 2, size / 2, 0,
        size / 2, size / 2, size / 2
    );

    gradient.addColorStop(0, "rgba(210, 228, 210, 0.55)");
    gradient.addColorStop(0.45, "rgba(190, 210, 190, 0.22)");
    gradient.addColorStop(1, "rgba(190, 210, 190, 0)");

    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    scene.textures.addCanvas("forest-fog", canvas);
}

function createFog(scene) {

    ensureFogTexture(scene);

    fogWisps = [];

    for (let index = 0; index < 5; index++) {

        const wisp = scene.add.image(0, 0, "forest-fog")
            .setDepth(-7)
            .setTint(0xaec4a8)
            .setAlpha(0.05 + Math.random() * 0.045);

        // normalised position keeps the fog responsive to resizes.
        wisp.fogX = Math.random();
        wisp.fogY = 0.3 + Math.random() * 0.36;
        wisp.fogScale = 0.42 + Math.random() * 0.22;
        wisp.fogSpeed = 10 + Math.random() * 10;
        wisp.fogPhase = Math.random() * Math.PI * 2;
        wisp.fogBaseY = 0;

        fogWisps.push(wisp);
    }
}

function updateFog(time, delta) {

    const seconds = delta / 1000;

    fogWisps.forEach((wisp) => {

        wisp.fogX += (wisp.fogSpeed * seconds) / Math.max(viewWidth, 1);

        if (wisp.fogX > 1.15) {
            wisp.fogX = -0.15;
        }

        wisp.x =
            wisp.fogX * viewWidth +
            Math.sin(time * 0.00018 + wisp.fogPhase) * 18;

        wisp.y =
            wisp.fogBaseY +
            Math.sin(time * 0.00034 + wisp.fogPhase) * 10;
    });
}

function updateWorldScroll(delta) {

    if (!backgroundImage || !groundVisual) {
        return;
    }

    const seconds = delta / 1000;
    const speed = getCurrentSpeed();

    // move the world under the runner so forward motion feels real.
    scrollX += speed * seconds;
    backgroundImage.tilePositionX = scrollX * 0.2;
    if (midgroundVisual) {
        midgroundVisual.tilePositionX = scrollX * 0.45;
    }
    groundVisual.tilePositionX = scrollX;
}

// responsive layout

function getSafeAreaInsets() {

    let probe = document.getElementById("safe-area-probe");

    if (!probe) {
        probe = document.createElement("div");
        probe.id = "safe-area-probe";
        probe.setAttribute("aria-hidden", "true");
        probe.style.cssText = [
            "position: fixed",
            "top: 0",
            "left: 0",
            "width: 0",
            "height: 0",
            "visibility: hidden",
            "pointer-events: none",
            "padding-top: env(safe-area-inset-top, 0px)",
            "padding-right: env(safe-area-inset-right, 0px)",
            "padding-bottom: env(safe-area-inset-bottom, 0px)",
            "padding-left: env(safe-area-inset-left, 0px)",
        ].join(";");

        document.body.appendChild(probe);
    }

    const style = window.getComputedStyle(probe);

    return {
        top: parseFloat(style.paddingTop) || 0,
        right: parseFloat(style.paddingRight) || 0,
        bottom: parseFloat(style.paddingBottom) || 0,
        left: parseFloat(style.paddingLeft) || 0,
    };
}

function applyLayout(width, height) {

    width = Math.max(320, Math.round(width));
    height = Math.max(240, Math.round(height));

    const insets = getSafeAreaInsets();

    viewWidth = width;
    viewHeight = height;

    // keep the game readable and playable at any screen size
    speedScale = Phaser.Math.Clamp(width / 900, 0.42, 1.35);
    hudScale = Phaser.Math.Clamp(height / 500, 0.62, 1.15);
    overlayScale = Phaser.Math.Clamp(
        Math.min(width / 520, height / 350), 0.7, 1.1
    );

    const previousGroundTop = groundTop;
    const playerFootOffset = player && player.body
        ? getPlayerFootOffset()
        : 32;
    const playerWasGrounded = Boolean(
        player && player.y >= previousGroundTop - playerFootOffset - 2
    );

    groundTop = height - GROUND_BOTTOM_MARGIN - GROUND_HEIGHT;
    const dy = groundTop - previousGroundTop;

    this.physics.world.setBounds(0, 0, width, height);

    // background: cover the whole screen

    const background = this.textures
        .get("forest-background")
        .getSourceImage();

    const cover = Math.max(
        width / background.width,
        height / background.height
    );

    backgroundImage
        .setSize(width, height)
        .setPosition(0, 0)
        .setTileScale(cover, cover);

    // keep the forest scene anchored nicely as the screen resizes.
    backgroundImage.tilePositionY = Math.max(0, (background.height * cover - height) * 0.35);

    backgroundShade
        .setDisplaySize(width, height)
        .setPosition(width / 2, height / 2);

    // ground

    ground.setSize(width, GROUND_HEIGHT);
    ground.setPosition(width / 2, groundTop + GROUND_HEIGHT / 2);
    ground.body.updateFromGameObject();

    groundVisual
        .setSize(width, GROUND_HEIGHT)
        .setPosition(0, groundTop)
        .setTileScale(2, GROUND_HEIGHT / 128);

    if (midgroundVisual) {
        const midHeight = Math.round(Phaser.Math.Clamp(height * 0.28, 120, 190));
        midgroundVisual
            .setSize(width, midHeight)
            .setPosition(0, groundTop + 8)
            .setTileScale(midHeight / 160, midHeight / 160);
    }

    groundEdge
        .setSize(width, 2)
        .setPosition(0, groundTop);

    fogWisps.forEach((wisp) => {

        const fogWidth = width * wisp.fogScale;
        const fogHeight = fogWidth * 0.42;

        wisp.fogBaseY = groundTop * wisp.fogY;

        wisp
            .setDisplaySize(fogWidth, fogHeight)
            .setPosition(wisp.fogX * width, wisp.fogBaseY);
    });

    // keep everything on the ground

    if (player && player.body) {
        // keep the runner forward enough to show runway ahead.
        player.x = Phaser.Math.Clamp(width * 0.24, 120, 220);

        if (playerWasGrounded) {
            // standing (or was about to land): keep the feet on the ground.
            player.y = groundTop - playerFootOffset;
            player.body.setVelocityY(0);
        } else {
            // mid-jump: preserve the height above the ground.
            player.y += dy;
        }

        player.body.updateFromGameObject();
    }

    if (zombie) {
        zombie.y = groundTop;
    }

    if (obstacles) {
        obstacles.getChildren().forEach((obstacle) => {
            obstacle.y += dy;
        });
    }

    if (boosts) {
        boosts.getChildren().forEach((boost) => {
            boost.y += dy;
        });
    }

    // hud

    const padLeft = Math.round(18 + 6 * hudScale + insets.left);
    const padRight = Math.round(18 + 6 * hudScale + insets.right);
    const padTop = Math.round(10 * hudScale + insets.top);

    const titleSize = Math.max(24, Math.round(38 * hudScale));
    const smallSize = Math.max(12, Math.round(18 * hudScale));
    const tinySize = Math.max(11, Math.round(16 * hudScale));

    titleText
        .setFontSize(titleSize)
        .setPosition(padLeft, padTop)
        .setVisible(hudVisible && width >= 400);

    let stackY = padTop + titleSize + Math.round(8 * hudScale);

    scoreText
        .setFontSize(smallSize)
        .setPosition(padLeft, stackY);

    stackY += Math.round(26 * hudScale);

    highScoreText
        .setFontSize(tinySize)
        .setPosition(padLeft, stackY);

    stackY += Math.round(24 * hudScale);

    livesText
        .setFontSize(smallSize)
        .setPosition(padLeft, stackY);

    if (width < 400) {

        // keep the narrower hud stacked on the left so nothing collides.
        boostText
            .setOrigin(0, 0)
            .setFontSize(smallSize)
            .setPosition(padLeft, stackY + smallSize + 6);

    } else {

        boostText
            .setOrigin(1, 0)
            .setFontSize(smallSize)
            .setPosition(
                width - padRight,
                padTop + titleSize + Math.round(10 * hudScale)
            );
    }

    pauseButton.setFontSize(smallSize);
    soundButton.setFontSize(tinySize);

    positionTopControls();

    instructionsText
        .setFontSize(tinySize)
        .setPosition(width / 2, padTop);

    instructionsText.setVisible(hudVisible && width >= 560);

    // overlays

    pauseShade
        .setDisplaySize(width, height)
        .setPosition(0, 0);

    pauseOverlay
        .setPosition(width / 2, height / 2)
        .setScale(overlayScale);

    // start screen + countdown

    startShade
        .setDisplaySize(width, height)
        .setPosition(0, 0);

    const startScale = Phaser.Math.Clamp(
        Math.min(width * 0.92 / 520, height * 0.9 / 340, 1.1),
        0.55,
        1.1
    );

    startOverlay
        .setPosition(width / 2, height / 2)
        .setScale(startScale);

    countdownText
        .setFontSize(
            Math.round(
                Phaser.Math.Clamp(Math.min(width, height) * 0.24, 56, 140)
            )
        )
        .setPosition(width / 2, height * 0.38);

    // touch controls

    if (jumpButton) {

        const jumpX = width - 44 - Math.round(22 + insets.right);
        const jumpY = height - 44 - Math.round(22 + insets.bottom);

        jumpButton.setPosition(jumpX, jumpY);
        jumpButtonLabel.setPosition(jumpX, jumpY);
    }

    // game over screen (if visible)

    if (gameOverShade) {
        gameOverShade
            .setDisplaySize(width, height)
            .setPosition(width / 2, height / 2);
    }

    if (gameOverOverlay) {
        gameOverOverlay
            .setPosition(width / 2, height / 2)
            .setScale(overlayScale);
    }
}

function positionTopControls() {

    if (!pauseButton) {
        return;
    }

    const insets = getSafeAreaInsets();
    const padRight = Math.round(18 + 6 * hudScale + insets.right);
    const padTop = Math.round(10 * hudScale + insets.top);
    const gap = Math.round(8 * hudScale);

    let x = viewWidth - padRight;

    if (pauseButton.visible) {
        pauseButton.setPosition(x, padTop);
        x -= pauseButton.width + gap;
    }

    if (fullscreenButton && fullscreenButton.visible) {
        fullscreenButton.setPosition(x, padTop);
        x -= fullscreenButton.width + gap;
    }

    if (soundButton && soundButton.visible) {
        soundButton.setPosition(x, padTop);
    }
}

// jumping

// distance from the sprite's origin to the bottom of its physics body.
function getPlayerFootOffset() {

    if (!player || !player.body) {
        return 32;
    }

    const body = player.body;

    return (
        (body.offset.y + body.sourceHeight - player.displayOriginY) *
        player.scaleY
    );
}

function getPlayerStandY() {
    return groundTop - getPlayerFootOffset();
}

function keepPlayerAboveGround() {

    if (!player || !player.body) {
        return;
    }

    const standY = getPlayerStandY();

    // safety net: never let the player sink into the ground, even after a
    // resize or a physics step that skipped separation.
    if (player.y > standY && player.body.velocity.y >= 0) {
        player.y = standY;
        player.body.setVelocityY(0);
    }
}

function getJumpVelocity() {
    return -500 * Phaser.Math.Clamp(viewHeight / 500, 0.85, 1.25);
}

function tryJump() {

    if (
        gameOver ||
        isPaused ||
        !gameStarted ||
        isCountingDown ||
        !player ||
        !player.body
    ) {
        return;
    }

    const grounded =
        player.body.blocked.down ||
        player.body.touching.down ||
        player.y >= groundTop - 34;

    if (grounded) {
        player.body.setVelocityY(getJumpVelocity());
        playSound("jump");
    }
}

// fullscreen

function getFullscreenElement() {
    return document.fullscreenElement ||
        document.webkitFullscreenElement ||
        null;
}

function isFullscreenAvailable() {
    const element = document.documentElement;

    return Boolean(
        element.requestFullscreen || element.webkitRequestFullscreen
    );
}

function enterFullscreen() {

    const element = document.documentElement;

    if (
        getFullscreenElement() ||
        (!element.requestFullscreen && !element.webkitRequestFullscreen)
    ) {
        updateFullscreenLabel.call(this);
        return;
    }

    try {
        const request = element.requestFullscreen
            ? element.requestFullscreen()
            : element.webkitRequestFullscreen();

        if (request && typeof request.catch === "function") {
            request.catch(() => {
                // some browsers/media queries refuse fullscreen; stay inline.
                updateFullscreenLabel.call(this);
            });
        }
    } catch (error) {
        updateFullscreenLabel.call(this);
    }
}

function exitFullscreen() {

    const exit = document.exitFullscreen || document.webkitExitFullscreen;

    if (!getFullscreenElement() || !exit) {
        return;
    }

    try {
        const request = exit.call(document);

        if (request && typeof request.catch === "function") {
            request.catch(() => {});
        }
    } catch (error) {
        // ignore: the browser will keep the current display mode.
    }
}

function toggleFullscreen() {

    if (getFullscreenElement()) {
        exitFullscreen();
    } else {
        enterFullscreen.call(this);
    }

    updateFullscreenLabel.call(this);
}

function updateFullscreenLabel() {

    if (!fullscreenButton) {
        return;
    }

    fullscreenButton.setText(
        getFullscreenElement() ? "EXIT" : "FULL"
    );

    positionTopControls();
}

// sound effects
// small synthesized blips: no audio files needed

function getAudioContext() {

    if (!audioContext) {

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
            return null;
        }

        try {
            audioContext = new AudioContextClass();
        } catch (error) {
            return null;
        }
    }

    if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
    }

    return audioContext;
}

function playTone(context, frequency, delay, duration, type, volume, endFrequency) {

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + delay;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);

    if (endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(
            Math.max(40, endFrequency),
            start + duration
        );
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
}

function playSound(name) {

    if (!soundEnabled) {
        return;
    }

    const context = getAudioContext();

    if (!context) {
        return;
    }

    try {

        if (name === "jump") {

            playTone(context, 420, 0, 0.12, "square", 0.06, 720);

        } else if (name === "boost") {

            playTone(context, 523, 0, 0.1, "triangle", 0.09);
            playTone(context, 659, 0.09, 0.1, "triangle", 0.09);
            playTone(context, 784, 0.18, 0.16, "triangle", 0.09);

        } else if (name === "hit") {

            playTone(context, 180, 0, 0.22, "sawtooth", 0.12, 70);

        } else if (name === "gameover") {

            playTone(context, 330, 0, 0.18, "square", 0.08);
            playTone(context, 262, 0.18, 0.18, "square", 0.08);
            playTone(context, 196, 0.36, 0.4, "square", 0.08);
        }

    } catch (error) {
        // audio is a nice-to-have; never let it break the game.
    }
}

function toggleSound() {

    soundEnabled = !soundEnabled;

    localStorage.setItem(
        soundPreferenceKey,
        soundEnabled ? "on" : "off"
    );

    updateSoundButton.call(this);

    if (soundEnabled) {
        playSound("boost");
        syncBackgroundMusic();
    } else {
        stopBackgroundMusic();
    }
}

function updateSoundButton() {

    if (!soundButton) {
        return;
    }

    soundButton.setText(soundEnabled ? "♪ ON" : "♪ OFF");
    soundButton.setColor(soundEnabled ? "#A8C77A" : "#BBBBBB");
}

function startBackgroundMusic() {

    if (musicTimer || !soundEnabled || gameOver || !gameStarted || isPaused) {
        return;
    }

    const context = getAudioContext();

    if (!context) {
        return;
    }

    musicStep = 0;

    const pattern = [73.42, 73.42, 110.0, 73.42, 87.31, 87.31, 98.0, 110.0];
    const accents = [1, 0, 0.7, 0, 0.9, 0, 0.7, 0.5];

    musicTimer = window.setInterval(() => {

        if (!soundEnabled || gameOver || !gameStarted || isPaused) {
            return;
        }

        const ctx = getAudioContext();

        if (!ctx) {
            return;
        }

        const index = musicStep % pattern.length;
        const freq = pattern[index];
        const accent = accents[index];

        try {

            // low pulse gives a tense, steady "chase" feel.
            playTone(ctx, freq, 0, 0.16, "triangle", 0.016 + accent * 0.01, freq * 0.98);

            // soft octave blip on strong beats.
            if (index % 4 === 0) {
                playTone(ctx, freq * 2, 0.02, 0.08, "sine", 0.007, freq * 2.1);
            }

            // light percussive tick.
            if (index === 2 || index === 6) {
                playTone(ctx, 220 + (index === 6 ? 35 : 0), 0, 0.045, "square", 0.0045, 170);
            }

        } catch (error) {
            // music is optional; never break gameplay.
        }

        musicStep++;

    }, 240);
}

function stopBackgroundMusic() {

    if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
    }
}

function syncBackgroundMusic() {

    if (soundEnabled && gameStarted && !gameOver && !isPaused) {
        startBackgroundMusic();
    } else {
        stopBackgroundMusic();
    }
}

// hud visibility

function setHudVisible(visible) {

    hudVisible = visible;

    [
        scoreText,
        highScoreText,
        livesText,
        boostText,
        pauseButton,
    ].forEach((object) => object.setVisible(visible));

    titleText.setVisible(visible && viewWidth >= 400);

    if (fullscreenButton) {
        fullscreenButton.setVisible(visible && isFullscreenAvailable());
    }

    // keep the sound control on the start screen, but hide it on game over.
    if (soundButton) {
        soundButton.setVisible(visible || !gameStarted);
    }

    instructionsText.setVisible(visible && viewWidth >= 560);

    positionTopControls();
}

// start screen + countdown

function startGame() {

    if (gameStarted) {
        return;
    }

    gameStarted = true;

    // unlock audio while we still have the player's tap/click gesture.
    getAudioContext();

    startShade.setVisible(false);
    startOverlay.setVisible(false);

    setHudVisible.call(this, true);
    syncBackgroundMusic();
    beginCountdown.call(this);
}

function beginCountdown() {

    isCountingDown = true;
    countdownIndex = 0;
    countdownTimer = countdownStepTime;

    showCountdownStep.call(this);
}

function showCountdownStep() {

    const isGo = countdownIndex === countdownSteps.length - 1;

    countdownText
        .setText(countdownSteps[countdownIndex])
        .setColor(isGo ? "#FFFFFF" : "#A8C77A")
        .setVisible(true)
        .setAlpha(1)
        .setScale(1.4);

    this.tweens.killTweensOf(countdownText);

    this.tweens.add({
        targets: countdownText,
        scale: 1,
        duration: 220,
        ease: "Back.easeOut",
    });
}

function updateCountdown(delta) {

    countdownTimer -= delta;

    if (countdownTimer > 0) {
        return;
    }

    countdownIndex++;

    if (countdownIndex >= countdownSteps.length) {
        finishCountdown.call(this);
        return;
    }

    countdownTimer = countdownStepTime;

    showCountdownStep.call(this);
}

function finishCountdown() {

    isCountingDown = false;
    countdownTimer = 0;

    countdownText.setVisible(false);
}

// update function
// runs repeatedly while the game is playing

function update(time, delta) {

    // stop game logic when paused or game over
    if (gameOver || isPaused || !gameStarted) {
        return;
    }

    // wait for the 3, 2, 1, go! countdown before gameplay starts
    if (isCountingDown) {
        updateCountdown.call(this, delta);
        return;
    }

    keepPlayerAboveGround();

    updateFog(time, delta);
    updateWorldScroll(delta);

    // temporary slowdown after losing a life

    if (isLifeSlow) {

        lifeSlowTimer -= delta;

        if (lifeSlowTimer <= 0) {

            isLifeSlow = false;
            lifeSlowTimer = 0;

            // restore the correct world speed
            setWorldSpeed(getCurrentSpeed());
        }
    }

    // track survival time

    gameTime += delta;

    // gradual difficulty progression
    // speed ramps up over time and is capped.

    const targetSpeed = Math.min(
        maxNormalSpeed,
        startingSpeed + Math.floor(gameTime / speedRampInterval) * speedRampAmount
    );

    const targetObstacleDelay = Phaser.Math.Clamp(
        maxObstacleDelay - Math.floor(gameTime / 6000) * 60,
        minObstacleDelay,
        maxObstacleDelay
    );

    if (normalSpeed !== targetSpeed) {

        normalSpeed = targetSpeed;

        if (!isBoostActive && !isLifeSlow) {
            setWorldSpeed(getCurrentSpeed());
        }
    }

    nextObstacleDelay = targetObstacleDelay;

    // keyboard jump

    if (
        Phaser.Input.Keyboard.JustDown(cursors.space) ||
        Phaser.Input.Keyboard.JustDown(cursors.up)
    ) {
        tryJump();
    }

    // spawn obstacles

    obstacleTimer += delta;

    if (obstacleTimer >= nextObstacleDelay) {

        spawnObstacle(this);

        obstacleTimer = 0;
        // small randomness keeps the rhythm from feeling mechanical.
        nextObstacleDelay = Phaser.Math.Between(
            Math.max(minObstacleDelay, targetObstacleDelay - 120),
            targetObstacleDelay
        );
    }

    // spawn speed boosts

    boostSpawnTimer += delta;

    if (
        boostSpawnTimer >= 8000 &&
        boosts.countActive(true) === 0
    ) {

        spawnBoost(this);

        boostSpawnTimer = 0;
    }

    // boost countdown

    if (isBoostActive) {

        boostTimer -= delta;

        boostText.setText(
            `BOOST ACTIVE: ${(boostTimer / 1000).toFixed(1)}s`
        );

        if (boostTimer <= 0) {

            isBoostActive = false;
            boostTimer = 0;

            setWorldSpeed(getCurrentSpeed());

            player.clearTint();

            showBoostReady();
        }
    }

    // remove obstacles

    obstacles.getChildren().forEach((obstacle) => {

        if (obstacle.x < -50) {

            score += isBoostActive ? 20 : 10;

            scoreText.setText(`Score: ${score}`);

            checkNewHighScore.call(this);

            obstacle.destroy();
        }
    });

    // remove missed boosts

    boosts.getChildren().forEach((boost) => {

        if (boost.x < -50) {
            boost.destroy();
        }
    });

    // zombie escape timer

    if (zombie.visible) {

        zombieEscapeTimer -= delta;

        if (zombieEscapeTimer <= 0) {
            hideZombie();
        }
    }
}

// create an obstacle

function spawnObstacle(scene) {

    const types = [
        {
            key: "zombie-obstacle",
            width: 90,
            height: 70,
            hitWidth: 70,
            hitHeight: 45,
            hitOffsetX: 10,
            hitOffsetY: 25,
        },
        {
            key: "fallen-log",
            width: 120,
            height: 58,
            hitWidth: 96,
            hitHeight: 30,
            hitOffsetX: 12,
            hitOffsetY: 26,
        },
        {
            key: "skull-pile",
            width: 84,
            height: 62,
            hitWidth: 62,
            hitHeight: 40,
            hitOffsetX: 11,
            hitOffsetY: 20,
        },
    ];

    const type = Phaser.Utils.Array.GetRandom(types);

    const obstacle = scene.add.image(
        viewWidth + 60, groundTop + 5, type.key
    );

    obstacle.setDisplaySize(type.width, type.height);
    obstacle.setOrigin(0.5, 1);

    scene.physics.add.existing(obstacle);
    obstacles.add(obstacle);

    obstacle.body.setAllowGravity(false);
    obstacle.body.setImmovable(true);
    obstacle.body.setSize(type.hitWidth, type.hitHeight);
    obstacle.body.setOffset(type.hitOffsetX, type.hitOffsetY);
    obstacle.body.setVelocityX(-getCurrentSpeed());
}

// new high score notification

function checkNewHighScore() {

    // only trigger once per run, and only when there was a record to beat.
    if (
        newHighScoreShown ||
        runStartHighScore <= 0 ||
        score <= runStartHighScore ||
        !newHighScoreText ||
        gameOver
    ) {
        return;
    }

    newHighScoreShown = true;

    const insets = getSafeAreaInsets();
    newHighScoreText
        .setPosition(viewWidth / 2, Math.round(10 * hudScale + insets.top + 8))
        .setVisible(true)
        .setAlpha(0)
        .setScale(0.6);

    this.tweens.killTweensOf(newHighScoreText);
    this.tweens.add({
        targets: newHighScoreText,
        alpha: 1,
        scale: 1,
        y: newHighScoreText.y + 18,
        duration: 260,
        ease: "Back.easeOut",
        yoyo: true,
        hold: 900,
        onComplete: () => {
            newHighScoreText.setVisible(false);
            newHighScoreText.setAlpha(1);
            newHighScoreText.setScale(1);
        },
    });
}

// create speed boost collectible

function spawnBoost(scene) {

    const boost = scene.add.star(
        viewWidth + 60, groundTop - 105, 5, 12, 24, 0xffd60a
    );

    scene.physics.add.existing(boost);

    boosts.add(boost);

    boost.body.setAllowGravity(false);
    boost.body.setImmovable(true);

    boost.body.setVelocityX(-getCurrentSpeed());
}

// collect speed boost

function collectBoost(playerObject, boost) {

    boost.destroy();

    playSound("boost");

    isBoostActive = true;
    boostTimer = boostDuration;

    setWorldSpeed(getCurrentSpeed());

    player.setTint(0x00d4ff);

    boostText
        .setColor("#00e5ff")
        .setBackgroundColor("rgba(0, 70, 85, 0.7)")
        .setText(`BOOST ACTIVE: ${(boostDuration / 1000).toFixed(1)}s`);

    this.tweens.killTweensOf(boostText);

    this.tweens.add({
        targets: boostText,
        scale: { from: 1.14, to: 1 },
        duration: 240,
        ease: "Back.easeOut",
    });
}

function showBoostReady() {

    boostText
        .setColor("#ffd60a")
        .setBackgroundColor("rgba(11, 17, 23, 0.55)")
        .setText("BOOST: READY");
}

// get current world speed

function getCurrentSpeed() {

    let speed =
        (isBoostActive ? boostedSpeed : normalSpeed) * speedScale;

    // apply slowdown after losing a life
    if (isLifeSlow) {
        speed *= lifeSlowMultiplier;
    }

    return speed;
}

// change speed of existing objects

function setWorldSpeed(speed) {

    obstacles.getChildren().forEach((obstacle) => {
        obstacle.body.setVelocityX(-speed);
    });

    boosts.getChildren().forEach((boost) => {
        boost.body.setVelocityX(-speed);
    });
}

// player damage feedback

function playDamageFeedback() {

    if (!this || !this.tweens || !player) {
        return;
    }

    // short red flash on the player.
    this.tweens.killTweensOf(player);
    player.setTintFill(0xff6666);
    this.time.delayedCall(90, () => {
        if (!player || !player.active) {
            return;
        }
        if (isBoostActive) {
            player.setTint(0x00d4ff);
        } else {
            player.clearTint();
        }
    });
    this.tweens.add({
        targets: player,
        alpha: 0.35,
        duration: 70,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
            if (player && player.active) {
                player.setAlpha(1);
            }
        },
    });

    // subtle camera shake.
    if (this.cameras && this.cameras.main) {
        this.cameras.main.shake(140, 0.006);
    }
}

// player hits an obstacle

function hitObstacle(playerObject, obstacle) {

    // prevent collisions when the game is stopped
    if (gameOver || isPaused) {
        return;
    }

    obstacle.destroy();

    playSound("hit");
    playDamageFeedback.call(this);

    zombieBumps++;
    showZombie();

    if (zombieBumps >= 3) {

        // if the player is on the last heart, the zombie catches them
        if (lives <= 1) {
            zombie.x = Math.max(60, player.x - 140);
            endGame.call(this);
            return;
        }

        // player loses one life
        lives--;

        // update hearts display
        const hearts =
            "♥ ".repeat(lives) + "♡ ".repeat(3 - lives);

        livesText.setText(`LIVES: ${hearts.trim()}`);

        // reset collision counter for the next life
        zombieBumps = 0;

        // slow the world after losing a life
        isLifeSlow = true;
        lifeSlowTimer = lifeSlowDuration;

        setWorldSpeed(getCurrentSpeed());
    }
}

// zombie visibility

function showZombie() {
    // keep a visible gap between the larger zombie and the player.
    const gap = Phaser.Math.Clamp(viewWidth * 0.28, 210, 280);
    zombie.x = Math.max(50, player.x - gap);
    zombie.setVisible(true);
    zombieEscapeTimer = zombieEscapeTime;
}

function hideZombie() {
    zombie.setVisible(false);
    zombieBumps = 0;
    zombieEscapeTimer = 0;
}

// end the game

function endGame() {

    gameOver = true;

    stopBackgroundMusic();

    playSound("gameover");

    setHudVisible.call(this, false);

    // save a new high score
    if (score > highScore) {

        highScore = score;

        localStorage.setItem(highScoreKey, highScore);

        highScoreText.setText(`Best: ${highScore}`);
    }

    // stop the player
    player.body.setVelocity(0, 0);
    player.body.setAllowGravity(false);
    player.anims.stop();

    // stop obstacles
    obstacles.getChildren().forEach((obstacle) => {
        obstacle.body.setVelocityX(0);
    });

    // stop boosts
    boosts.getChildren().forEach((boost) => {
        boost.body.setVelocityX(0);
    });

    // game over background

    gameOverShade = this.add.rectangle(
        viewWidth / 2, viewHeight / 2,
        viewWidth, viewHeight, 0x000000, 0.65
    ).setDepth(100);

    // game over panel

    const panel = this.add.rectangle(
        0, 0, 470, 310, 0x263D2B
    );

    panel.setStrokeStyle(3, 0x647A43);

    // game title

    const gameTitle = this.add.text(0, -125, "RUN BRO", {
        fontSize: "20px",
        color: "#A8C77A",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // game over heading

    const gameOverHeading = this.add.text(0, -85, "GAME OVER", {
        fontSize: "36px",
        color: "#702D3A",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // zombie message

    const zombieMessage = this.add.text(
        0, -45, "The zombie caught you!", {
            fontSize: "17px",
            color: "#FFFFFF",
        }
    ).setOrigin(0.5);

    // final score

    const finalScore = this.add.text(0, 0, `FINAL SCORE: ${score}`, {
        fontSize: "23px",
        color: "#FFFFFF",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // best score

    const bestScore = this.add.text(0, 35, `BEST SCORE: ${highScore}`, {
        fontSize: "19px",
        color: "#A8C77A",
    }).setOrigin(0.5);

    // restart button

    const restartText = this.add.text(
        0, 100, "PLAY AGAIN", {
            fontSize: "23px",
            color: "#FFFFFF",
            backgroundColor: "#647A43",
            padding: { x: 25, y: 12 },
            fontStyle: "bold",
        }
    );

    restartText.setOrigin(0.5);

    restartText.setInteractive({ useHandCursor: true });

    // button hover effect
    restartText.on("pointerover", () => {
        restartText.setAlpha(0.7);
    });

    restartText.on("pointerout", () => {
        restartText.setAlpha(1);
    });

    // restart game
    restartText.on("pointerdown", () => {
        this.scene.restart();
    });

    gameOverOverlay = this.add.container(
        viewWidth / 2, viewHeight / 2, [
            panel,
            gameTitle,
            gameOverHeading,
            zombieMessage,
            finalScore,
            bestScore,
            restartText,
        ]
    );

    gameOverOverlay.setDepth(101);
    gameOverOverlay.setScale(overlayScale);
}

// pause and resume the game

function togglePause() {

    // don't allow pausing after game over or before the game starts
    if (gameOver || !gameStarted) {
        return;
    }

    isPaused = !isPaused;

    if (isPaused) {

        // pause physics and player animation
        this.physics.world.pause();

        player.anims.pause();

        pauseShade.setVisible(true);
        pauseOverlay.setVisible(true);

        pauseButton.setText("RESUME");
        positionTopControls();

    } else {

        // resume physics and player animation
        this.physics.world.resume();

        player.anims.resume();

        pauseShade.setVisible(false);
        pauseOverlay.setVisible(false);

        pauseButton.setText("PAUSE");
        positionTopControls();
    }

    syncBackgroundMusic();
}

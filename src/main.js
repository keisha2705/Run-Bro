
import Phaser from "phaser";
import "./style.css";

// ==========================================
// GAME SETTINGS
// ==========================================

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
        // Fill the whole screen and let the layout adapt on resize
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    },

    input: {
        // Allow tapping with several fingers on phones
        activePointers: 3,
    },

    scene: {
        preload: preload,
        create: create,
        update: update,
    },
};

// ==========================================
// GAME OBJECTS
// ==========================================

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
let groundTexture;
let groundVisual;
let groundEdge;
let fogWisps = [];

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

// ==========================================
// RESPONSIVE LAYOUT
// ==========================================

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

// ==========================================
// GAME VALUES
// ==========================================

let score = 0;
let highScore = 0;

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

let isBoostActive = false;
let boostTimer = 0;

const startingSpeed = 450;
let normalSpeed = startingSpeed;

const lateGameSpeed = 550;
const boostedSpeed = 700;
const boostDuration = 15000;

const zombieEscapeTime = 50000;

let gameTime = 0;
let zombieBumps = 0;
let zombieEscapeTimer = 0;

// Life system
let lives = 3;

let lifeSlowTimer = 0;
let isLifeSlow = false;

const lifeSlowDuration = 3000;
const lifeSlowMultiplier = 0.65;

const highScoreKey = "runBroHighScore";
const soundPreferenceKey = "runBroSoundEnabled";

let soundEnabled = true;
let audioContext = null;

// ==========================================
// CREATE THE GAME
// ==========================================

const game = new Phaser.Game(config);

// Handy while developing: inspect the running game from the browser console
if (import.meta.env.DEV) {
    window.__RUN_BRO__ = game;
}

// ==========================================
// LOAD GAME ASSETS
// ==========================================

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
    this.load.image("zombie-land", "/assets/zombie-land.png");
}

// ==========================================
// CREATE FUNCTION
// Runs once when the game starts
// ==========================================

function create() {

    // Reset game values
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
    gameTime = 0;

    zombieBumps = 0;
    zombieEscapeTimer = 0;
    lives = 3;

    isBoostActive = false;
    boostTimer = 0;

    isLifeSlow = false;
    lifeSlowTimer = 0;

    normalSpeed = startingSpeed;

    // Load saved high score
    highScore = Number(localStorage.getItem(highScoreKey)) || 0;
    soundEnabled = localStorage.getItem(soundPreferenceKey) !== "off";

    // Phones and tablets get bigger touch controls
    isTouchDevice =
        window.matchMedia("(pointer: coarse)").matches ||
        navigator.maxTouchPoints > 0;

    // ======================================
    // BACKGROUND
    // ======================================

    backgroundImage = this.add.image(0, 0, "forest-background")
        .setDepth(-10);

    backgroundShade = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.18)
        .setDepth(-9);

    ground = this.add.rectangle(
        0, 0, 10, GROUND_HEIGHT, 0x1b2418
    );
    ground.setDepth(0).setVisible(false);

    this.physics.add.existing(ground, true);

    ensureGroundTexture(this);

    groundVisual = this.add.image(0, 0, "forest-ground")
        .setOrigin(0, 0)
        .setDepth(-2);

    groundEdge = this.add.rectangle(
        0, 0, 10, 2, 0x9eb77a, 0.38
    ).setOrigin(0, 0).setDepth(-1.5);

    groundTexture = this.add.image(0, 0, "zombie-land")
        .setDepth(-1)
        .setAlpha(0.9);

    createFog(this);

    // ======================================
    // PLAYER
    // ======================================

    player = this.physics.add.sprite(
        150, 384, "player"
    );

    player.setScale(0.18);
    player.setDepth(10);

    // Adjust collision area
    player.body.setSize(360, 600);
    player.body.setOffset(90, 80);

    player.setCollideWorldBounds(true);

    // Running animation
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

    // ======================================
    // ZOMBIE
    // ======================================

    zombie = this.physics.add.sprite(90, 385, "zombie");
    zombie.setScale(0.62);
    zombie.setOrigin(0.5, 1);
    zombie.setVisible(false);
    zombie.setDepth(8);
    zombie.body.setAllowGravity(false);
    zombie.body.setImmovable(true);
    zombie.body.setSize(130, 180);
    zombie.body.setOffset(20, 10);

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

    // ======================================
    // GROUPS
    // ======================================

    obstacles = this.physics.add.group();
    boosts = this.physics.add.group();

    // Detect collisions
    this.physics.add.overlap(
        player, obstacles, hitObstacle, null, this
    );

    this.physics.add.overlap(
        player, boosts, collectBoost, null, this
    );

    // ======================================
    // KEYBOARD CONTROLS
    // ======================================

    cursors = this.input.keyboard.createCursorKeys();

    // ======================================
    // MOBILE CONTROLS
    // ======================================

    // Multi-touch support (jump with one finger, tap pause with another)
    this.input.addPointer(2);

    this.input.on("pointerdown", (pointer, currentlyOver) => {

        // First tap on a phone enters fullscreen (a tap counts as a gesture)
        if (
            isTouchDevice &&
            !hasTriedAutoFullscreen &&
            (!currentlyOver || currentlyOver.length === 0)
        ) {
            hasTriedAutoFullscreen = true;
            enterFullscreen.call(this);
        }

        // Taps on buttons are handled by the buttons themselves
        if (currentlyOver && currentlyOver.length > 0) {
            return;
        }

        tryJump();
    });

    // ======================================
    // GAME TITLE
    // ======================================

    titleText = this.add.text(0, 0, "RUN BRO", {
        fontSize: "38px",
        color: "#ffffff",
        fontStyle: "bold",
    }).setShadow(2, 2, "#000000", 4);

    // ======================================
    // SCORE
    // ======================================

    scoreText = this.add.text(0, 0, "Score: 0", {
        fontSize: "18px",
        color: "#ffffff",
    }).setShadow(2, 2, "#000000", 4);

    // ======================================
    // HIGH SCORE
    // ======================================

    highScoreText = this.add.text(
        0, 0, `Best: ${highScore}`, {
            fontSize: "16px",
            color: "#ffff00",
        }
    ).setShadow(2, 2, "#000000", 4);

    // ======================================
    // LIVES DISPLAY
    // ======================================

    livesText = this.add.text(
        0, 0, "LIVES: ♥ ♥ ♥", {
            fontSize: "18px",
            color: "#A8C77A",
            fontStyle: "bold",
        }
    ).setShadow(2, 2, "#000000", 4);

    // ======================================
    // BOOST STATUS
    // ======================================

    boostText = this.add.text(
        0, 0, "BOOST: READY", {
            fontSize: "18px",
            color: "#ffd60a",
            backgroundColor: "rgba(11, 17, 23, 0.55)",
            padding: { x: 9, y: 4 },
        }
    ).setOrigin(1, 0).setShadow(2, 2, "#000000", 4);

    // ======================================
    // PAUSE BUTTON
    // ======================================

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

    // ======================================
    // FULLSCREEN BUTTON
    // ======================================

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

    // iOS Safari can't fullscreen a canvas, so hide the button there.
    // Adding the game to the home screen still launches it fullscreen.
    if (!isFullscreenAvailable()) {
        fullscreenButton.setVisible(false);
    }

    fullscreenButton.on("pointerdown", () => {
        toggleFullscreen.call(this);
    });

    // ======================================
    // SOUND BUTTON
    // ======================================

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

    // ======================================
    // PAUSE SCREEN
    // ======================================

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

    // Pause button interaction
    pauseButton.on("pointerdown", () => {
        togglePause.call(this);
    });

    // Resume button interaction
    resumeText.on("pointerdown", () => {
        togglePause.call(this);
    });

    // ESC keyboard shortcut
    this.input.keyboard.on("keydown-ESC", () => {
        togglePause.call(this);
    });

    // ======================================
    // INSTRUCTIONS
    // ======================================

    instructionsText = this.add.text(
        0, 0,
        isTouchDevice ? "TAP TO JUMP" : "SPACE / ↑ TO JUMP",
        {
            fontSize: "16px",
            color: "#ffffff",
        }
    ).setOrigin(0.5, 0).setShadow(2, 2, "#000000", 4);

    // ======================================
    // ON-SCREEN JUMP BUTTON (TOUCH)
    // ======================================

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

    // ======================================
    // START SCREEN
    // ======================================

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

    // ======================================
    // COUNTDOWN
    // ======================================

    countdownText = this.add.text(0, 0, "", {
        fontSize: "96px",
        color: "#A8C77A",
        fontStyle: "bold",
    }).setOrigin(0.5).setDepth(902).setShadow(3, 3, "#000000", 8);

    countdownText.setVisible(false);

    // ======================================
    // RESPONSIVE LAYOUT + FULLSCREEN EVENTS
    // ======================================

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

// ==========================================
// ENVIRONMENT TEXTURES
// Generated in code so the game keeps using
// its existing asset files.
// ==========================================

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

    // Faint strata so the ground keeps a pixel-art feel when stretched.
    context.fillStyle = "rgba(255, 255, 255, 0.035)";

    for (let y = 12; y < 128; y += 22) {
        context.fillRect(0, y, 32, 1);
    }

    scene.textures.addCanvas("forest-ground", canvas);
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

        // Normalised position keeps the fog responsive to resizes.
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

// ==========================================
// RESPONSIVE LAYOUT
// ==========================================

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

    // Keep the game readable and playable at any screen size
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

    // ======================================
    // BACKGROUND: COVER THE WHOLE SCREEN
    // ======================================

    const background = this.textures
        .get("forest-background")
        .getSourceImage();

    const cover = Math.max(
        width / background.width,
        height / background.height
    );

    backgroundImage
        .setDisplaySize(background.width * cover, background.height * cover)
        .setPosition(width / 2, height / 2);

    backgroundShade
        .setDisplaySize(width, height)
        .setPosition(width / 2, height / 2);

    // ======================================
    // GROUND
    // ======================================

    ground.setSize(width, GROUND_HEIGHT);
    ground.setPosition(width / 2, groundTop + GROUND_HEIGHT / 2);
    ground.body.updateFromGameObject();

    groundVisual
        .setDisplaySize(width, GROUND_HEIGHT)
        .setPosition(0, groundTop);

    groundEdge
        .setSize(width, 2)
        .setPosition(0, groundTop);

    groundTexture
        .setDisplaySize(width, 110)
        .setPosition(width / 2, groundTop + 20);

    fogWisps.forEach((wisp) => {

        const fogWidth = width * wisp.fogScale;
        const fogHeight = fogWidth * 0.42;

        wisp.fogBaseY = groundTop * wisp.fogY;

        wisp
            .setDisplaySize(fogWidth, fogHeight)
            .setPosition(wisp.fogX * width, wisp.fogBaseY);
    });

    // ======================================
    // KEEP EVERYTHING ON THE GROUND
    // ======================================

    if (player && player.body) {
        player.x = Phaser.Math.Clamp(width * 0.16, 80, 150);

        if (playerWasGrounded) {
            // Standing (or was about to land): keep the feet on the ground.
            player.y = groundTop - playerFootOffset;
            player.body.setVelocityY(0);
        } else {
            // Mid-jump: preserve the height above the ground.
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

    // ======================================
    // HUD
    // ======================================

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

        // Keep the narrower HUD stacked on the left so nothing collides.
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

    // ======================================
    // OVERLAYS
    // ======================================

    pauseShade
        .setDisplaySize(width, height)
        .setPosition(0, 0);

    pauseOverlay
        .setPosition(width / 2, height / 2)
        .setScale(overlayScale);

    // ======================================
    // START SCREEN + COUNTDOWN
    // ======================================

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

    // ======================================
    // TOUCH CONTROLS
    // ======================================

    if (jumpButton) {

        const jumpX = width - 44 - Math.round(22 + insets.right);
        const jumpY = height - 44 - Math.round(22 + insets.bottom);

        jumpButton.setPosition(jumpX, jumpY);
        jumpButtonLabel.setPosition(jumpX, jumpY);
    }

    // ======================================
    // GAME OVER SCREEN (IF VISIBLE)
    // ======================================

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

// ==========================================
// JUMPING
// ==========================================

// Distance from the sprite's origin to the bottom of its physics body.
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

    // Safety net: never let the player sink into the ground, even after a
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

// ==========================================
// FULLSCREEN
// ==========================================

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
                // Some browsers/media queries refuse fullscreen; stay inline.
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
        // Ignore: the browser will keep the current display mode.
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

// ==========================================
// SOUND EFFECTS
// Small synthesized blips: no audio files needed
// ==========================================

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
        // Audio is a nice-to-have; never let it break the game.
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
    }
}

function updateSoundButton() {

    if (!soundButton) {
        return;
    }

    soundButton.setText(soundEnabled ? "♪ ON" : "♪ OFF");
    soundButton.setColor(soundEnabled ? "#A8C77A" : "#BBBBBB");
}

// ==========================================
// HUD VISIBILITY
// ==========================================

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

    // Keep the sound control on the start screen, but hide it on game over.
    if (soundButton) {
        soundButton.setVisible(visible || !gameStarted);
    }

    instructionsText.setVisible(visible && viewWidth >= 560);

    positionTopControls();
}

// ==========================================
// START SCREEN + COUNTDOWN
// ==========================================

function startGame() {

    if (gameStarted) {
        return;
    }

    gameStarted = true;

    // Unlock audio while we still have the player's tap/click gesture.
    getAudioContext();

    startShade.setVisible(false);
    startOverlay.setVisible(false);

    setHudVisible.call(this, true);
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

// ==========================================
// UPDATE FUNCTION
// Runs repeatedly while the game is playing
// ==========================================

function update(time, delta) {

    // Stop game logic when paused or game over
    if (gameOver || isPaused || !gameStarted) {
        return;
    }

    // Wait for the 3, 2, 1, GO! countdown before gameplay starts
    if (isCountingDown) {
        updateCountdown.call(this, delta);
        return;
    }

    keepPlayerAboveGround();

    updateFog(time, delta);

    // ======================================
    // TEMPORARY SLOWDOWN AFTER LOSING A LIFE
    // ======================================

    if (isLifeSlow) {

        lifeSlowTimer -= delta;

        if (lifeSlowTimer <= 0) {

            isLifeSlow = false;
            lifeSlowTimer = 0;

            // Restore the correct world speed
            setWorldSpeed(getCurrentSpeed());
        }
    }

    // ======================================
    // TRACK SURVIVAL TIME
    // ======================================

    gameTime += delta;

    // Increase speed after 20 seconds
    if (gameTime >= 20000 && normalSpeed !== lateGameSpeed) {

        normalSpeed = lateGameSpeed;

        if (!isBoostActive) {
            setWorldSpeed(getCurrentSpeed());
        }
    }

    // ======================================
    // KEYBOARD JUMP
    // ======================================

    if (
        Phaser.Input.Keyboard.JustDown(cursors.space) ||
        Phaser.Input.Keyboard.JustDown(cursors.up)
    ) {
        tryJump();
    }

    // ======================================
    // SPAWN OBSTACLES
    // ======================================

    obstacleTimer += delta;

    if (obstacleTimer >= 1500) {

        spawnObstacle(this);

        obstacleTimer = 0;
    }

    // ======================================
    // SPAWN SPEED BOOSTS
    // ======================================

    boostSpawnTimer += delta;

    if (
        boostSpawnTimer >= 8000 &&
        boosts.countActive(true) === 0
    ) {

        spawnBoost(this);

        boostSpawnTimer = 0;
    }

    // ======================================
    // BOOST COUNTDOWN
    // ======================================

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

    // ======================================
    // REMOVE OBSTACLES
    // ======================================

    obstacles.getChildren().forEach((obstacle) => {

        if (obstacle.x < -50) {

            score += isBoostActive ? 20 : 10;

            scoreText.setText(`Score: ${score}`);

            obstacle.destroy();
        }
    });

    // ======================================
    // REMOVE MISSED BOOSTS
    // ======================================

    boosts.getChildren().forEach((boost) => {

        if (boost.x < -50) {
            boost.destroy();
        }
    });

    // ======================================
    // ZOMBIE ESCAPE TIMER
    // ======================================

    if (zombie.visible) {

        zombieEscapeTimer -= delta;

        if (zombieEscapeTimer <= 0) {
            hideZombie();
        }
    }
}

// ==========================================
// CREATE AN OBSTACLE
// ==========================================

function spawnObstacle(scene) {

    const obstacle = scene.add.image(
        viewWidth + 60, groundTop + 5, "zombie-obstacle"
    );
    obstacle.setDisplaySize(90, 70);
    obstacle.setOrigin(0.5, 1);

    scene.physics.add.existing(obstacle);

    obstacles.add(obstacle);

    obstacle.body.setAllowGravity(false);
    obstacle.body.setImmovable(true);
    obstacle.body.setSize(70, 45);
    obstacle.body.setVelocityX(-getCurrentSpeed());
}

// ==========================================
// CREATE SPEED BOOST COLLECTIBLE
// ==========================================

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

// ==========================================
// COLLECT SPEED BOOST
// ==========================================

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

// ==========================================
// GET CURRENT WORLD SPEED
// ==========================================

function getCurrentSpeed() {

    let speed =
        (isBoostActive ? boostedSpeed : normalSpeed) * speedScale;

    // Apply slowdown after losing a life
    if (isLifeSlow) {
        speed *= lifeSlowMultiplier;
    }

    return speed;
}

// ==========================================
// CHANGE SPEED OF EXISTING OBJECTS
// ==========================================

function setWorldSpeed(speed) {

    obstacles.getChildren().forEach((obstacle) => {
        obstacle.body.setVelocityX(-speed);
    });

    boosts.getChildren().forEach((boost) => {
        boost.body.setVelocityX(-speed);
    });
}

// ==========================================
// PLAYER HITS AN OBSTACLE
// ==========================================

function hitObstacle(playerObject, obstacle) {

    // Prevent collisions when the game is stopped
    if (gameOver || isPaused) {
        return;
    }

    obstacle.destroy();

    playSound("hit");

    zombieBumps++;
    showZombie();

    if (zombieBumps >= 3) {

        // If the player is on the last heart, the zombie catches them
        if (lives <= 1) {
            zombie.x = player.x - 30;
            endGame.call(this);
            return;
        }

        // Player loses one life
        lives--;

        // Update hearts display
        const hearts =
            "♥ ".repeat(lives) + "♡ ".repeat(3 - lives);

        livesText.setText(`LIVES: ${hearts.trim()}`);

        // Reset collision counter for the next life
        zombieBumps = 0;

        // Slow the world after losing a life
        isLifeSlow = true;
        lifeSlowTimer = lifeSlowDuration;

        setWorldSpeed(getCurrentSpeed());
    }
}

// ==========================================
// ZOMBIE VISIBILITY
// ==========================================

function showZombie() {
    zombie.x = Math.max(60, player.x - 150);
    zombie.setVisible(true);
    zombieEscapeTimer = zombieEscapeTime;
}

function hideZombie() {
    zombie.setVisible(false);
    zombieBumps = 0;
    zombieEscapeTimer = 0;
}

// ==========================================
// END THE GAME
// ==========================================

function endGame() {

    gameOver = true;

    playSound("gameover");

    setHudVisible.call(this, false);

    // Save a new high score
    if (score > highScore) {

        highScore = score;

        localStorage.setItem(highScoreKey, highScore);

        highScoreText.setText(`Best: ${highScore}`);
    }

    // Stop the player
    player.body.setVelocity(0, 0);
    player.body.setAllowGravity(false);
    player.anims.stop();

    // Stop obstacles
    obstacles.getChildren().forEach((obstacle) => {
        obstacle.body.setVelocityX(0);
    });

    // Stop boosts
    boosts.getChildren().forEach((boost) => {
        boost.body.setVelocityX(0);
    });

    // ======================================
    // GAME OVER BACKGROUND
    // ======================================

    gameOverShade = this.add.rectangle(
        viewWidth / 2, viewHeight / 2,
        viewWidth, viewHeight, 0x000000, 0.65
    ).setDepth(100);

    // ======================================
    // GAME OVER PANEL
    // ======================================

    const panel = this.add.rectangle(
        0, 0, 470, 310, 0x263D2B
    );

    panel.setStrokeStyle(3, 0x647A43);

    // ======================================
    // GAME TITLE
    // ======================================

    const gameTitle = this.add.text(0, -125, "RUN BRO", {
        fontSize: "20px",
        color: "#A8C77A",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // ======================================
    // GAME OVER HEADING
    // ======================================

    const gameOverHeading = this.add.text(0, -85, "GAME OVER", {
        fontSize: "36px",
        color: "#702D3A",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // ======================================
    // ZOMBIE MESSAGE
    // ======================================

    const zombieMessage = this.add.text(
        0, -45, "The zombie finally caught you!", {
            fontSize: "17px",
            color: "#FFFFFF",
        }
    ).setOrigin(0.5);

    // ======================================
    // FINAL SCORE
    // ======================================

    const finalScore = this.add.text(0, 0, `FINAL SCORE: ${score}`, {
        fontSize: "23px",
        color: "#FFFFFF",
        fontStyle: "bold",
    }).setOrigin(0.5);

    // ======================================
    // BEST SCORE
    // ======================================

    const bestScore = this.add.text(0, 35, `BEST SCORE: ${highScore}`, {
        fontSize: "19px",
        color: "#A8C77A",
    }).setOrigin(0.5);

    // ======================================
    // RESTART BUTTON
    // ======================================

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

    // Button hover effect
    restartText.on("pointerover", () => {
        restartText.setAlpha(0.7);
    });

    restartText.on("pointerout", () => {
        restartText.setAlpha(1);
    });

    // Restart game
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

// ==========================================
// PAUSE AND RESUME THE GAME
// ==========================================

function togglePause() {

    // Don't allow pausing after game over or before the game starts
    if (gameOver || !gameStarted) {
        return;
    }

    isPaused = !isPaused;

    if (isPaused) {

        // Pause physics and player animation
        this.physics.world.pause();

        player.anims.pause();

        pauseShade.setVisible(true);
        pauseOverlay.setVisible(true);

        pauseButton.setText("RESUME");
        positionTopControls();

    } else {

        // Resume physics and player animation
        this.physics.world.resume();

        player.anims.resume();

        pauseShade.setVisible(false);
        pauseOverlay.setVisible(false);

        pauseButton.setText("PAUSE");
        positionTopControls();
    }
}
  
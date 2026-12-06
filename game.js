/* jshint esversion: 6 */

const Phaser = window.Phaser;

class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
    this.assetPath = 'assets/';
  }

  init() {
    // Stub petStats so medicine doesn't error
    this.petStats = {
      health: 100
    };

    // The medicine (pill) tool is off the menu: it did nothing. The four that remain are spaced evenly by the layout below, which works from this list's length. Was: ['feed', 'play', 'clean', 'lights', 'medicine']
    this.menuIcons = ['feed', 'play', 'clean', 'lights'];
    this.submenuOptions = {
      feed: ['Slider', 'Chicken Rings', 'Mozzarella Sticks'],
      play: ['Play'],
      clean: ['Clean'],
      lights: ['Turn On', 'Turn Off'],
      medicine: ['Give']
    };

    this.submenuIndex = 0;
    this.submenuOpen = false;
    this.petDirection = 1;
    this.hasPoop = false;
    this.poopAnimationTimer = null;
    this.lightsOn = true;
    this.craving = 1;
  }

  preload() {
    this.load.image('title', `${this.assetPath}title.png`);
    this.load.image('title-off', `${this.assetPath}title-off.png`);
    this.load.image('cravey', `${this.assetPath}cravey.png`);
    this.load.image('cravey-sleep', `${this.assetPath}cravey-sleep.png`);
    this.load.image('sleep-message', `${this.assetPath}sleep-message.png`);
    this.load.image('feed', `${this.assetPath}icon-feed.png`);
    this.load.image('play', `${this.assetPath}icon-play.png`);
    this.load.image('clean', `${this.assetPath}icon-clean.png`);
    this.load.image('lights', `${this.assetPath}icon-lights.png`);
    this.load.image('icon-lights-off', `${this.assetPath}icon-lights-off.png`);
    this.load.image('medicine', `${this.assetPath}icon-medicine.png`);
    this.load.image('poop', `${this.assetPath}poop.png`);
    this.load.image('poop_2', `${this.assetPath}poop_2.png`);
    this.load.audio('beat', `${this.assetPath}play-beat.mp3`);

    // slider burger + chicken rings + mozzarella sticks
    this.load.image('burger', `${this.assetPath}icon-burger.png`);
    this.load.image('chicken', `${this.assetPath}icon-chicken.png`);
    this.load.image('mozzarella', `${this.assetPath}icon-mozzarella.png`);
  }


  create() {
    this.pet = this.add.image(180, 210, 'cravey').setScale(0.20);
    this.groundY = this.pet.y;

    this.titleImage = this.add.image(180, 40, 'title')
      .setOrigin(0.5).setScale(0.19);

    this.cravingText = this.add.text(180, 75, 'Craving: ' + this.craving, {
      fontFamily: 'PressStart2P',
      fontSize: '14px',
      color: '#000'
    }).setOrigin(0.5);

    const maskY = this.cravingText.y + this.cravingText.displayHeight / 2 + 10;
    const maskShape = this.add.graphics();
    maskShape.fillRect(0, maskY, this.sys.game.config.width, this.sys.game.config.height);
    this.burgerMask = maskShape.createGeometryMask();

    // in create(), replace your existing craving timer with this:

    this.cravingFlashTween = null;

    this.time.addEvent({
      delay: 3000,
      loop: true,
      callback: () => {
        // bump the counter up to 10
        if (this.craving < 10) {
          this.craving++;
        }

        // flashing at 8 & 9
        if (this.craving === 8 || this.craving === 9) {
          // start flash tween once
          if (!this.cravingFlashTween) {
            this.cravingFlashTween = this.tweens.add({
              targets: this.cravingText,
              alpha: 0,
              duration: 400,
              yoyo: true,
              repeat: -1
            });
          }
          this.cravingText
            .setScale(1)
            .setText('Craving: ' + this.craving);
        }
        // full panic at 10
        else if (this.craving === 10) {
          // stop the flash
          if (this.cravingFlashTween) {
            this.cravingFlashTween.stop();
            this.cravingText.alpha = 1;
          }
          // big red warning
          this.cravingText
            .setText('FEED CRAVEY!')
            .setScale(1.5)
            .setColor('#000');
        }
        // back to normal below 8
        else {
          if (this.cravingFlashTween) {
            this.cravingFlashTween.stop();
            this.cravingFlashTween = null;
            this.cravingText.alpha = 1;
          }
          // choose black in lights‐on, white in lights‐off
          const baseColor = this.lightsOn ? '#000' : '#fff';
          this.cravingText
            .setScale(1)
            .setColor(baseColor)
            .setText('Craving: ' + this.craving);
        }
      }
    });

    this.sleepMessage = this.add.image(180, 105, 'sleep-message')
      .setOrigin(0.5).setScale(0.15).setVisible(false);

    this.idleHop = this.tweens.timeline({
      targets: this.pet,
      loop: -1,
      tweens: [{
          y: this.groundY - 10,
          duration: 400,
          yoyo: true,
          ease: 'Sine.easeInOut',
          onStart: () => this.idlePause = false,
          onComplete: () => this.idlePause = true
        },
        {
          duration: 500
        }
      ]
    });

    this.instructionText = this.add.text(180, 360,
      'Use ←/→ to navigate, ↑ to open menu.', {
        fontFamily: 'PressStart2P',
        fontSize: '12px',
        color: '#000'
      }).setOrigin(0.5);

    this.submenuTextItems = [];
    for (let i = 0; i < 5; i++) {
      this.submenuTextItems.push(
        this.add.text(180, 300 + i * 18, '', {
          fontFamily: 'PressStart2P',
          fontSize: '10px',
          color: '#000'
        }).setOrigin(0.5).setVisible(false)
      );
    }

    this.currentMenu = 0;
    const offsetX = 10; // bezel offset
    this.menuBar = this.add.container(offsetX, 370);

    const w = this.sys.game.config.width; // 360
    const xOff = 52;
    // The bar is shifted right by the bezel offset, so the row has to give that offset back twice to sit centred: the space to the right of the last tool then matches the space to the left of the first.
    const space = (w - 2 * offsetX - 2 * xOff) / (this.menuIcons.length - 1);

    this.iconImages = this.menuIcons.map((key, i) => {
      return this.add.image(xOff + space * i, 30, key)
        .setScale(0.05)
        .setInteractive();
    });
    this.menuBar.add(this.iconImages);

    this.poopSprite = this.add.image(180, this.groundY + 20, 'poop')
      .setScale(0.1).setVisible(false);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    this.cycleMenu(0);
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) {
      if (!this.submenuOpen) this.cycleMenu(-1);
      else if (this.submenuIndex > 0) {
        this.submenuIndex--;
        this.renderSubmenu();
      }
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) {
      if (!this.submenuOpen) this.cycleMenu(1);
      else {
        const opts = this.submenuOptions[this.menuIcons[this.currentMenu]];
        if (this.submenuIndex < opts.length - 1) {
          this.submenuIndex++;
          this.renderSubmenu();
        }
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      if (!this.submenuOpen) this.openSubmenu(this.menuIcons[this.currentMenu]);
      else if (this.submenuIndex > 0) {
        this.submenuIndex--;
        this.renderSubmenu();
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) {
      if (this.submenuOpen) {
        const opts = this.submenuOptions[this.menuIcons[this.currentMenu]];
        if (this.submenuIndex < opts.length - 1) {
          this.submenuIndex++;
          this.renderSubmenu();
        } else {
          this.closeSubmenu();
        }
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.enterKey) && this.submenuOpen) {
      this.selectSubmenu();
    }

    // pet movement
    this.pet.x += 0.2 * this.petDirection;
    const edgeR = this.craving === 10 ? 3 : 324;
    const edgeL = this.craving === 10 ? 3 : 36;
    if (this.pet.x > edgeR || this.pet.x < edgeL) {
      this.petDirection *= -1;
      this.pet.flipX = this.petDirection < 0;
    }
  }

  cycleMenu(dir) {
    this.closeSubmenu();
    this.currentMenu = (this.currentMenu + dir + this.menuIcons.length) % this.menuIcons.length;
    this.iconImages.forEach((ico, i) =>
      ico.setScale(i === this.currentMenu ? 0.07 : 0.05)
    );
    this.instructionText.setText('Use ←/→ to navigate, ↑ to open menu.');
  }

  openSubmenu(key) {
    this.submenuOpen = true;
    this.submenuIndex = 0;
    const opts = this.submenuOptions[key];
    this.submenuTextItems.forEach((t, i) => {
      t.setVisible(i < opts.length)
        .setText((i === this.submenuIndex ? '> ' : '  ') + opts[i]);
    });
    this.instructionText.setText('Use ↑/↓ to scroll, Enter to select, ↓ at bottom to close.');
  }

  renderSubmenu() {
    const opts = this.submenuOptions[this.menuIcons[this.currentMenu]];
    this.submenuTextItems.forEach((t, i) =>
      t.setText((i === this.submenuIndex ? '> ' : '  ') + opts[i])
    );
  }

  selectSubmenu() {
    const key = this.menuIcons[this.currentMenu];
    const option = this.submenuOptions[key][this.submenuIndex];
    this.handleMenuSelect(key, option);
    this.closeSubmenu();
  }

  closeSubmenu() {
    this.submenuOpen = false;
    this.submenuTextItems.forEach(t => t.setVisible(false).setText(''));
    this.instructionText.setText('Use ←/→ to navigate, ↑ to open menu.');
  }

  handleMenuSelect(menuKey, option) {
    if (menuKey === 'feed') this.feedCravey(option);
    else if (menuKey === 'play') this.playDance();
    else if (menuKey === 'clean') this.cleanPoop();
    else if (menuKey === 'lights') this.toggleLights(option);
    else if (menuKey === 'medicine') this.giveMedicine();
    this.instructionText.setText('Cravey used: ' + option);
  }

  giveMedicine() {
    if (this.petStats.health < 80) {
      this.petStats.health = Math.min(this.petStats.health + 25, 100);
    } else {
      this.instructionText.setText('No med needed');
    }
  }

  feedCravey(item) {
    let iconKey = null;
    if (item === 'Slider') iconKey = 'burger';
    else if (item === 'Chicken Rings') iconKey = 'chicken';
    else if (item === 'Mozzarella Sticks') iconKey = 'mozzarella';

    if (iconKey) {
      this.craving = Math.max(this.craving - 5, 0);
      this.cravingText.setText('Craving: ' + this.craving);

      const dropX = Phaser.Math.Between(60, 300);
      const sprite = this.add.image(dropX, -50, iconKey).setScale(0.15);
      sprite.setMask(this.burgerMask);

      this.tweens.add({
        targets: sprite,
        y: this.groundY + 50,
        duration: 1000,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          const runTween = this.tweens.add({
            targets: this.pet,
            x: dropX,
            duration: 600,
            onUpdate: () => {
              if (Math.abs(this.pet.x - dropX) < 8) {
                sprite.destroy();
                runTween.stop();
                this.tweens.timeline({
                  targets: this.pet,
                  tweens: [{
                      scale: 0.20 * 1.25,
                      duration: 100
                    },
                    {
                      scale: 0.20 * 1.5,
                      duration: 100
                    },
                    {
                      scale: 0.20 * 1.25,
                      duration: 100
                    },
                    {
                      scale: 0.20 * 1.0,
                      duration: 100
                    }
                  ],
                  onComplete: () => {
                    this.pet.setScale(0.20);
                    this._doPoopSequence();
                  }
                });
              }
            }
          });
        }
      });

      return;
    }
    this._doPoopSequence();
  }

  _doPoopSequence() {
    if (this.hasPoop) return;
    this.hasPoop = true;

    const prevDir = this.petDirection;
    const prevFlip = this.pet.flipX;

    this.time.delayedCall(15000, () => {
      this.petDirection = 0;
      this.idleHop.pause();

      this.tweens.timeline({
        targets: this.pet,
        tweens: [{
            alpha: 1,
            duration: 1000
          },
          {
            alpha: 1,
            duration: 1000,
            onComplete: () => this.pet.flipX = !this.pet.flipX
          },
          {
            alpha: 1,
            duration: 1000,
            onComplete: () => this.pet.flipX = !this.pet.flipX
          },
          {
            alpha: 1,
            duration: 1000,
            onComplete: () => {
              const offX = this.pet.flipX ? -70 : 70;
              this.poopSprite
                .setPosition(this.pet.x + offX, this.groundY + 51.5)
                .setVisible(true);
              this.startPoopAnimation();
              this.petDirection = prevDir;
              this.pet.flipX = prevFlip;
              this.idleHop.resume();
            }
          }
        ]
      });
    });
  }

  startPoopAnimation() {
    if (this.poopAnimationTimer) this.poopAnimationTimer.remove(false);
    let toggle = false;
    this.poopAnimationTimer = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        this.poopSprite.setTexture(toggle ? 'poop_2' : 'poop');
        toggle = !toggle;
      }
    });
  }

  cleanPoop() {
    if (this.hasPoop) {
      if (this.poopAnimationTimer) this.poopAnimationTimer.remove(false);
      this.tweens.timeline({
        targets: this.poopSprite,
        tweens: [{
            alpha: 0,
            duration: 200
          },
          {
            alpha: 1,
            duration: 200
          },
          {
            alpha: 0,
            duration: 200
          },
          {
            alpha: 1,
            duration: 200
          },
          {
            alpha: 0,
            duration: 200
          }
        ],
        onComplete: () => {
          this.hasPoop = false;
          this.poopSprite.setVisible(false).setAlpha(1).setTexture('poop');
        }
      });
    }
  }

  toggleLights(option) {
    const li = this.menuIcons.indexOf('lights');
    if (option === 'Turn On') {
      this.lightsOn = true;
      this.cameras.main.setBackgroundColor('#a4b39a');
      this.titleImage.setTexture('title');
      this.iconImages[li].setTexture('lights');
      this.instructionText.setColor('#000');
      this.submenuTextItems.forEach(t => t.setColor('#000'));
      this.cravingText.setColor('#000');
      this.pet.setTexture('cravey');
      this.sleepMessage.setVisible(false);
      this.idleHop.resume();
    } else {
      this.lightsOn = false;
      this.cameras.main.setBackgroundColor('#000');
      this.titleImage.setTexture('title-off');
      this.iconImages[li].setTexture('icon-lights-off');
      this.instructionText.setColor('#fff');
      this.submenuTextItems.forEach(t => t.setColor('#fff'));
      this.cravingText.setColor('#fff');
      this.pet.setTexture('cravey-sleep');
      this.sleepMessage.setVisible(true);
      this.idleHop.pause();
    }
  }

  playDance() {
    this.isDancing = true;
    this.idleHop.stop();
    if (this.sound.get('beat')) this.sound.stopAll();
    this.sound.play('beat', {
      loop: true
    });

    let dir = 1;
    this.playHop = this.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        dir *= -1;
        this.pet.flipX = dir < 0;
        this.tweens.add({
          targets: this.pet,
          x: this.pet.x + (10 * dir),
          y: this.groundY - 0,
          duration: 150,
          yoyo: true,
          ease: 'Power1'
        });
      }
    });

    this.time.delayedCall(7520, () => {
      this.sound.stopAll();
      if (this.playHop) this.playHop.remove();
      this.isDancing = false;
      this.idleHop = this.tweens.timeline({
        targets: this.pet,
        loop: -1,
        tweens: [{
            y: this.groundY - 10,
            duration: 400,
            yoyo: true,
            ease: 'Sine.easeInOut',
            onStart: () => this.idlePause = false,
            onComplete: () => this.idlePause = true
          },
          {
            duration: 500
          }
        ]
      });
    });
  }
}

// Phaser config
const config = {
  type: Phaser.AUTO,
  width: 360,
  height: 440,
  backgroundColor: '#a4b39a',
  parent: 'game-container',
  scene: [MainScene]
};

new Phaser.Game(config);
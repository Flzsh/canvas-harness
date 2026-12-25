// Adapted from Gary Wu's pull request #47 to Canvas Harness.
/*! Canvas Harness 3.5 feature catalogue. Packaged files only; no account data. */
(function(root){
 'use strict';
 const KEY='reserve:features',HINT='reserve:features-hint';
 // The popup's "On Canvas" switch. Off = no add-on at all on Canvas, not only no dashboard (forSwitch, resolve, setSwitch);
 // OFFHINT is its synchronous copy in the Canvas origin's localStorage, so a page opened while off is plain from its first frame.
 const ON='reserve:enabled',OFFHINT='reserve:off';
 const feature=(id,name,group,js=[],css=[],needs=[])=>({id,name,label:name,group,files:{js,css},needs});
 const catalogue=[
  feature('dashboard','Dashboard & assignments','Study',['views.js','app.js','dashboard-model.js','work-model.js','dashboard-view.js','dashboard.js','handin-tool.js']),
  feature('deadline-changes','What’s new','Study',['deadline-model.js','deadline-changes.js','whatsnew-model.js','whatsnew.js'],[],['dashboard']),
  feature('planner','Planner & home widgets','Study',['planner-model.js','help-plan.js','planner-ui.js','hand-in.js','week-rings-model.js','week-rings.js','widgets.js','agent-home.js'],[],['dashboard']),
  feature('grades','Grades','Study',['grades-view.js','feedback-model.js','feedback-view.js'],['feedback.css'],['dashboard']),
  feature('materials','Materials library','Study',['materials-ui.js','zip-writer.js','course-zip.js'],[],['dashboard']),
  feature('course-hub','Course hub & inbox','Study',['course-hub-model.js','course-hub-ui.js'],[],['dashboard','materials']),
  feature('course-files','My links & files','Study',['course-files.js','course-file-open.js','course-links-ui.js'],['course-links.css'],['course-hub','pdf']),
  feature('math','Math tools','Study',['math.js']),
  feature('gpa','GPA calculator','Study',['gpa-ui.js'],['gpa.css'],['tools']),
  feature('tools','Quick open & study tools','Study',['quick-open.js','toolbox-resize.js','toolbox.js','toolbox-session.js','native-tools.js','multitask.js']),
  // Multitask (the desk): Split opens a second Canvas Harness, or a page, a PDF or a tool, in panes beside the page
  feature('desk','Split','Study',['pane-path.js','multitask-bus.js','multitask-layout.js','desk-model.js','desk-art.js','desk-kinds.js','desk-picker.js','mt-pdf-pane.js','desk-shell.js'],['desk.css'],['tools']),
  feature('course-search','Course search','Study',['course-search-index.js','course-search.js'],[],['tools']),
  feature('customization','Appearance editor','Personalize',['market-site.js','media-store.js','media-frame.js','frame-editor.js','custom-kits.js','pack-common.js','band-kit.js','theme-pack.js','pet-pack.js','preset-pack.js','band-pieces.js','data-theme.js','packs.js','make-your-own.js','customize-ui.js'],['media-frame.css','frame-editor.css'],['dashboard']),
  feature('scene-themes','Scene themes','Personalize',['scene-themes.js','painted-rooms.js'],['scene-themes.css'],['dashboard']),
  feature('arrange','Arrange the workspace','Personalize',['workspace-gestures.js'],[],['dashboard']),
  feature('dark-hours','Dark hours','Personalize',['dark-hours.js'],[],['customization']),
  feature('course-art','Course artwork','Drawings',['subject-art-data.js','subject-art.js','generic-art.js','course-art.js'],['subject-art.css']),
  feature('quick-pack','Local artwork packs','Drawings',['quick-pack.js','quick-upload.js','quick-upload-ui.js'],[],['customization','course-art']),
  feature('pony','Pony companion','Drawings',['pet-art.js','pet-film.js','biscuit-context-selector.js','biscuit-control-request.js','biscuit-controls.js','biscuit-details.js','biscuit-engine.js','biscuit-facts.js','biscuit-inference.js','biscuit-intent.js','biscuit-language.js','biscuit-learn.js','biscuit-mind.js','biscuit-parse.js','biscuit-places.js','biscuit-planner.js','biscuit-registry.js','biscuit-replies.js','biscuit-rules.js','biscuit-selection.js','biscuit-semantics.js','biscuit-trees.js','biscuit-values.js','biscuit-workflow.js','biscuit-answer.js','biscuit-view.js','pony-brain.js','pony-ask.js','pets.js'],['pet.css'],['planner']),
  feature('motion','Living drawings & motion','Drawings',['startup-art.js','motion.js'],['startup-art.css']),
  feature('canvas-nav','Drawn Canvas navigation','Canvas',['canvas-nav.js'],['canvas-nav.css']),
  feature('course-nav','Drawn course menu & modules','Canvas',['course-nav-art.js','course-nav.js','modules-page.js'],['course-nav.css','course-nav-art.css','modules-page.css']),
  feature('native-appearance','Native page appearance','Canvas',['native-appearance.js','native-page.js','dark-pages.js'],['native-page.css','dark-pages.css']),
  feature('pdf','PDF reader','Extras',['pdf-art.js','pdf-model.js','pdf-host.js'],['pdf-host.css']),
  feature('focus-room','Focus room','Extras',['focus-room-art.js','focus-room.js'],['focus-room.css'],['planner']),
  feature('review-deck','Review deck','Extras',['review-deck-model.js','review-deck-art.js','review-deck.js'],['review-deck.css'],['dashboard']),
  feature('grade-impact','Grade impact','Extras',['grade-impact-art.js','grade-rules.js','grade-impact.js'],['grade-impact.css'],['grades']),
  feature('play','Play & submission celebrations','Extras',['submit-celebrate.js']),
  feature('ai','AI help','Extras',['study-tools.js','study-prompts.js','study-writes.js','math-render.js','study-ui.js','study-band.js','overnight.js','ai-context.js','agent-prompts.js','agent-data.js','agent-actions.js','agent-runtime.js','ai-canvas-bridge.js','agent-client.js','ai-source.js'],['agent.css','study-band.css'],['tools']),
  feature('demo-mode','Screen sharing','Extras',['demo-mode.js'],[],['customization']),
  feature('developer','Developer tools','Extras',['developer.js'],[],['tools'])
 ];
 // Retained public modules keep their relative order; new helpers precede their consumers.
 const order=[
   "site.js",
   "developer.js",
   "core.js",
   "api.js",
   "personal-work.js",
   "custom-art.js",
   "workspace-arrange.js",
   "workspace-gestures.js",
   "media-reference.js",
   "customization-model.js",
   "backup-media.js",
   "gpa-model.js",
   "page-preferences.js",
   "storage.js",
   "quick-pack.js",
   "quick-upload.js",
   "quick-upload-ui.js",
   "math.js",
   "ui-utils.js",
   "icons.js",
   "home-bits.js",
   "subject-art-data.js",
   "subject-art.js",
   "generic-art.js",
   "course-art.js",
   "views.js",
   "app.js",
   "deadline-model.js",
   "deadline-changes.js",
   "whatsnew-model.js",
   "whatsnew.js",
   "handin-tool.js",
   "session.js",
   "dashboard-model.js",
   "work-model.js",
   "material-model.js",
   "materials-ui.js",
   "zip-writer.js",
   "course-zip.js",
   "course-hub-model.js",
   "course-files.js",
   "course-file-open.js",
   "course-links-ui.js",
   "course-hub-ui.js",
   "grade-impact-art.js",
   "grade-rules.js",
   "grade-impact.js",
   "review-deck-model.js",
   "review-deck-art.js",
   "review-deck.js",
   "grades-view.js",
   "feedback-model.js",
   "feedback-view.js",
   "market-site.js",
   "media-store.js",
   "media-frame.js",
   "frame-editor.js",
   "agent-clock.js",
   "study-kind.js",
   "pony-ask.js",
   "custom-kits.js",
   "pack-common.js",
   "band-kit.js",
   "theme-pack.js",
   "pet-pack.js",
   "preset-pack.js",
   "band-pieces.js",
   "data-theme.js",
   "packs.js",
   "make-your-own.js",
   "customize-ui.js",
   "dashboard-view.js",
   "motion.js",
   "quick-open.js",
   "toolbox-resize.js",
   "study-tools.js",
   "study-prompts.js",
   "study-writes.js",
   "math-render.js",
   "study-ui.js",
   "study-band.js",
   "overnight.js",
   "ai-context.js",
   "agent-prompts.js",
   "agent-data.js",
   "agent-actions.js",
   "agent-runtime.js",
   "ai-canvas-bridge.js",
   "agent-client.js",
   "agent-home.js",
   "ai-source.js",
   "gpa-ui.js",
   "course-search-index.js",
   "course-search.js",
   "toolbox.js",
   "toolbox-session.js",
   "native-appearance.js",
   "native-page.js",
   "dark-pages.js",
   "native-tools.js",
   "multitask.js",
   "pane-path.js",
   "multitask-bus.js",
   "multitask-layout.js",
   "desk-model.js",
   "desk-art.js",
   "desk-kinds.js",
   "desk-picker.js",
   "mt-pdf-pane.js",
   "desk-shell.js",
   "planner-model.js",
   "help-plan.js",
   "pet-art.js",
   "pet-film.js",
   "biscuit-registry.js",
   "biscuit-workflow.js",
   "biscuit-parse.js",
   "biscuit-language.js",
   "biscuit-semantics.js",
   "biscuit-controls.js",
   "biscuit-control-request.js",
   "biscuit-replies.js",
   "biscuit-details.js",
   "biscuit-trees.js",
   "biscuit-learn.js",
   "biscuit-values.js",
   "biscuit-rules.js",
   "biscuit-intent.js",
   "biscuit-selection.js",
   "biscuit-context-selector.js",
   "biscuit-inference.js",
   "biscuit-facts.js",
   "biscuit-mind.js",
   "biscuit-places.js",
   "biscuit-engine.js",
   "biscuit-planner.js",
   "biscuit-answer.js",
   "biscuit-view.js",
   "pony-brain.js",
   "pets.js",
   "planner-ui.js",
   "hand-in.js",
   "week-rings-model.js",
   "week-rings.js",
   "focus-room-art.js",
   "focus-room.js",
   "widgets.js",
   "addons-art.js",
   "addons-panel.js",
   "calendar.js",
   "sync-pane.js",
   "settings-dock.js",
   "scene-themes.js",
   "painted-rooms.js",
   "dashboard.js",
   "canvas-nav.js",
   "course-nav-art.js",
   "course-nav.js",
   "modules-page.js",
   "dark-hours.js",
   "demo-mode.js",
   "pdf-art.js",
   "pdf-model.js",
   "pdf-host.js",
   "submit-celebrate.js",
   "content.js"
 ];
 const dashboardCSS=['app.css','dashboard.css','workspace.css','refresh.css','subject-art.css','customize.css','media-frame.css','frame-editor.css','addons-panel.css','settings-dock.css','gpa.css','selection.css','responsive-layout.css','widgets.css','pet.css','scene-themes.css','agent.css','study-band.css','course-links.css','focus-room.css','review-deck.css','grade-impact.css','feedback.css'];
 const startupCSS=['startup.css','startup-art.css','canvas-nav.css','course-nav.css'];
 const nativeCSS=['app.css','dashboard.css','workspace.css','refresh.css','gpa.css'];
 // customize.css and widgets.css are core: besides the editor and the widgets they hold the dashboard's setting-driven layout (hidden columns, card styles,
 // arrange grips), which every preset needs. Only the editor's scripts belong to the Appearance editor.
 const core={js:['features.js','site.js','agent-clock.js','core.js','api.js','study-kind.js','personal-work.js','custom-art.js','workspace-arrange.js','media-reference.js','customization-model.js','backup-media.js','gpa-model.js','page-preferences.js','storage.js','ui-utils.js','icons.js','home-bits.js','session.js','material-model.js','content.js','startup.js','first-run.js','page-switch.js','feature-loader.js','addons-art.js','addons-panel.js','calendar.js','sync-pane.js','settings-dock.js'],css:['startup.css','first-run.css','app.css','dashboard.css','workspace.css','refresh.css','customize.css','addons-panel.css','settings-dock.css','selection.css','responsive-layout.css','widgets.css']};
 // Prepaint drawings must not wait for the worker. Other mandatory files stay
 // interleaved with optional files in the original main declaration's order.
 // (dark-pages.js too: Canvas's pages in the dark draw their first frame from the page-start group, as the drawn menus do,
 //  and start or stop with "Native page appearance" through early(); the worker never puts it in a second time)
 const staticJS=['startup-art.js','site.js','core.js','api.js','personal-work.js','custom-art.js','workspace-arrange.js','dark-pages.js','canvas-nav.js','course-nav-art.js','course-nav.js'];
 core.assets=['background.js','popup.html','icon.svg','account-writes.js','market.js','market-bridge.js','market-worker.js','market-holds.js','market-media.js',
  // the first run: three files the worker puts into the page while one is under way (first-run.js and its styles are the manifest's own)
  'first-run-art.js','first-run-layout.js','first-run-studio.js',
  // Deadline alerts: the rules and the worker's part (background.js imports both), the popup's row, panel and drawings; never put into a page
  // The same plans on another computer: the rules and the worker's part (background.js imports both)
  'sync-model.js','sync-worker.js',
  'deadline-alerts.js','deadline-alerts-worker.js','popup-alerts.js','popup-alerts.css','alerts-art.js',
  // "Make it yours" in the same studio: put into Home when its settings open
  'studio-kit.js','studio-bench.js','studio-desk.js',
  // Multitask (the desk): the worker's side of the panes, imported by background.js like the worker itself
  'pane-worker.js'];
 catalogue.find(f=>f.id==='pdf').files.assets=['pdf-reader.html','pdf-reader.js','pdf-reader.css','pdf-art.css','pdf-library.mjs','pdf-worker.mjs','pdf-polyfills.js','vendor/pdfjs/pdf.mjs','vendor/pdfjs/pdf.worker.mjs'];
 catalogue.find(f=>f.id==='ai').files.assets=['ai-panel.html','ai-panel.js','ai-panel.css','overnight.html','overnight-page.js','overnight.css'];
 // Biscuit's drawn frames, one run to a file, and the same in a painted page's strokes: read by pet-film.js as he needs them
 catalogue.find(f=>f.id==='pony').files.assets='stand look flick walk stroll trot turn crouch lie rest glance lower sleep read cheer leap held'.split(' ').flatMap(run=>
  ['','-strokes'].map(hand=>'pets/biscuit/'+run+hand+'.json'));
 catalogue.find(f=>f.id==='play').files.assets=['submit-scenes.js','play-art.js','play-space.js','play-physics.js','play-tools.js','play-tools.css'];
 catalogue.find(f=>f.id==='scene-themes').files.assets=[
   "themes/blueprint/blueprint-card.png",
   "themes/blueprint/blueprint-panel.png",
   "themes/blueprint/icon-bulb.png",
   "themes/blueprint/icon-divider.png",
   "themes/blueprint/icon-gear.png",
   "themes/blueprint/icon-orbit.png",
   "themes/blueprint/icon-pendulum.png",
   "themes/blueprint/icon-rocket.png",
   "themes/blueprint/poster.jpg",
   "themes/blueprint/sky.mp4",
   "themes/blueprint/theme.css",
   "themes/christmas/christmas-card.png",
   "themes/christmas/christmas-panel.png",
   "themes/christmas/ground.png",
   "themes/christmas/icon-cane.png",
   "themes/christmas/icon-flake.png",
   "themes/christmas/icon-gift.png",
   "themes/christmas/icon-mug.png",
   "themes/christmas/icon-stocking.png",
   "themes/christmas/icon-tree.png",
   "themes/christmas/poster.jpg",
   "themes/christmas/sky.mp4",
   "themes/christmas/theme.css",
   "themes/newyear/divider.png",
   "themes/newyear/focus-bank-1.webp",
   "themes/newyear/focus-bank-2.webp",
   "themes/newyear/focus-fire-far.webp",
   "themes/newyear/focus-fire-firelight.webp",
   "themes/newyear/focus-fire-front.webp",
   "themes/newyear/focus-fire-mid.webp",
   "themes/newyear/focus-fire-near.webp",
   "themes/newyear/focus-glint.webp",
   "themes/newyear/focus-lake-far.webp",
   "themes/newyear/focus-lake-front.webp",
   "themes/newyear/focus-lake-mid.webp",
   "themes/newyear/focus-lake-mid2.webp",
   "themes/newyear/focus-lake-near.webp",
   "themes/newyear/focus-moon-rain.webp",
   "themes/newyear/focus-moon.webp",
   "themes/newyear/focus-rain-far.webp",
   "themes/newyear/focus-rain-front.webp",
   "themes/newyear/focus-rain-mid.webp",
   "themes/newyear/focus-rain-near.webp",
   "themes/newyear/focus-sky-clear.webp",
   "themes/newyear/focus-sky-fire.webp",
   "themes/newyear/focus-sky-rain.webp",
   "themes/newyear/focus-sky-second.webp",
   "themes/newyear/focus-sky-winter.webp",
   "themes/newyear/focus-stream-far.webp",
   "themes/newyear/focus-stream-front.webp",
   "themes/newyear/focus-stream-mid.webp",
   "themes/newyear/focus-stream-mid2.webp",
   "themes/newyear/focus-stream-near.webp",
   "themes/newyear/focus-winter-far.webp",
   "themes/newyear/focus-winter-front.webp",
   "themes/newyear/focus-winter-mid.webp",
   "themes/newyear/focus-winter-mid2.webp",
   "themes/newyear/focus-winter-near.webp",
   "themes/newyear/focus-wisp-1.webp",
   "themes/newyear/focus-wisp-2.webp",
   "themes/newyear/frame-card.png",
   "themes/newyear/frame-panel.png",
   "themes/newyear/grades-back.webp",
   "themes/newyear/grades-things.webp",
   "themes/newyear/ground.png",
   "themes/newyear/icon-bell.png",
   "themes/newyear/icon-clock.png",
   "themes/newyear/icon-firework.png",
   "themes/newyear/icon-glass.png",
   "themes/newyear/icon-horn.png",
   "themes/newyear/icon-tower.png",
   "themes/newyear/plate-main.png",
   "themes/newyear/poster.jpg",
   "themes/newyear/room-bar.webp",
   "themes/newyear/room-board.webp",
   "themes/newyear/room-brass.webp",
   "themes/newyear/room-card-fire.webp",
   "themes/newyear/room-card-lake.webp",
   "themes/newyear/room-card-rain.webp",
   "themes/newyear/room-card-stream.webp",
   "themes/newyear/room-card-winter.webp",
   "themes/newyear/room-dark.webp",
   "themes/newyear/room-flame.webp",
   "themes/newyear/room-flame2.webp",
   "themes/newyear/room-flame3.webp",
   "themes/newyear/room-iron.webp",
   "themes/newyear/room-iron2.webp",
   "themes/newyear/room-leaf.webp",
   "themes/newyear/room-left.webp",
   "themes/newyear/room-mid.webp",
   "themes/newyear/room-moon.webp",
   "themes/newyear/room-near.webp",
   "themes/newyear/room-oak.webp",
   "themes/newyear/room-oak2.webp",
   "themes/newyear/room-paper.webp",
   "themes/newyear/room-plume.webp",
   "themes/newyear/room-rust.webp",
   "themes/newyear/room-wall.webp",
   "themes/newyear/room-wax.webp",
   "themes/newyear/sky.mp4",
   "themes/newyear/theme.css",
  "themes/maple/ground.jpg","themes/maple/icon-acorn.png",
   "themes/maple/icon-apple.png",
   "themes/maple/icon-maple.png",
   "themes/maple/icon-oak.png",
   "themes/maple/icon-pinecone.png",
   "themes/maple/icon-pumpkin.png",
   "themes/maple/maple-card.png",
   "themes/maple/maple-panel.png",
   "themes/maple/poster.jpg",
   "themes/maple/sky.mp4",
   "themes/maple/theme.css",
   "themes/sea/icon-coral.png",
   "themes/sea/icon-fish.png",
   "themes/sea/icon-jelly.png",
   "themes/sea/icon-ray.png",
   "themes/sea/icon-shell.png",
   "themes/sea/icon-turtle.png",
   "themes/sea/poster.jpg",
   "themes/sea/sea-card.png",
   "themes/sea/sea-panel.png",
   "themes/sea/sky.mp4",
   "themes/sea/theme.css",
   "themes/starry/button.png",
   "themes/starry/divider.png",
   "themes/starry/focus-bank-1.webp",
   "themes/starry/focus-bank-2.webp",
   "themes/starry/focus-fire-far.webp",
   "themes/starry/focus-fire-firelight.webp",
   "themes/starry/focus-fire-front.webp",
   "themes/starry/focus-fire-mid.webp",
   "themes/starry/focus-fire-near.webp",
   "themes/starry/focus-glint.webp",
   "themes/starry/focus-lake-far.webp",
   "themes/starry/focus-lake-front.webp",
   "themes/starry/focus-lake-mid.webp",
   "themes/starry/focus-lake-mid2.webp",
   "themes/starry/focus-lake-near.webp",
   "themes/starry/focus-moon-rain.webp",
   "themes/starry/focus-moon.webp",
   "themes/starry/focus-rain-far.webp",
   "themes/starry/focus-rain-front.webp",
   "themes/starry/focus-rain-mid.webp",
   "themes/starry/focus-rain-near.webp",
   "themes/starry/focus-sky-clear.webp",
   "themes/starry/focus-sky-rain.webp",
   "themes/starry/focus-sky-second.webp",
   "themes/starry/focus-stream-far.webp",
   "themes/starry/focus-stream-front.webp",
   "themes/starry/focus-stream-mid.webp",
   "themes/starry/focus-stream-mid2.webp",
   "themes/starry/focus-stream-near.webp",
   "themes/starry/focus-winter-far.webp",
   "themes/starry/focus-winter-front.webp",
   "themes/starry/focus-winter-mid.webp",
   "themes/starry/focus-winter-mid2.webp",
   "themes/starry/focus-winter-near.webp",
   "themes/starry/focus-wisp-1.webp",
   "themes/starry/focus-wisp-2.webp",
   "themes/starry/frame-card.png",
   "themes/starry/frame-panel.png",
   "themes/starry/grades-back.webp",
   "themes/starry/grades-things.webp",
   "themes/starry/ground.png",
   "themes/starry/icon-cottage.png",
   "themes/starry/icon-cypress.png",
   "themes/starry/icon-moon.png",
   "themes/starry/icon-star.png",
   "themes/starry/icon-sunflower.png",
   "themes/starry/icon-swirl.png",
   "themes/starry/pill-on.png",
   "themes/starry/pill.png",
   "themes/starry/poster.jpg",
   "themes/starry/room-bar.webp",
   "themes/starry/room-board.webp",
   "themes/starry/room-brass.webp",
   "themes/starry/room-card-fire.webp",
   "themes/starry/room-card-lake.webp",
   "themes/starry/room-card-rain.webp",
   "themes/starry/room-card-stream.webp",
   "themes/starry/room-card-winter.webp",
   "themes/starry/room-dark.webp",
   "themes/starry/room-flame.webp",
   "themes/starry/room-flame2.webp",
   "themes/starry/room-flame3.webp",
   "themes/starry/room-iron.webp",
   "themes/starry/room-iron2.webp",
   "themes/starry/room-leaf.webp",
   "themes/starry/room-left.webp",
   "themes/starry/room-mid.webp",
   "themes/starry/room-moon.webp",
   "themes/starry/room-near.webp",
   "themes/starry/room-oak.webp",
   "themes/starry/room-oak2.webp",
   "themes/starry/room-paper.webp",
   "themes/starry/room-plume.webp",
   "themes/starry/room-rust.webp",
   "themes/starry/room-wall.webp",
   "themes/starry/room-wax.webp",
   "themes/starry/sheet.png",
   "themes/starry/sky.mp4",
   "themes/starry/theme.css",
   "themes/stars/icon-binary.png",
   "themes/stars/icon-cluster.png",
   "themes/stars/icon-galaxy.png",
   "themes/stars/icon-giant.png",
   "themes/stars/icon-nebula.png",
   "themes/stars/icon-redgiant.png",
   "themes/stars/poster.jpg",
   "themes/stars/sky.html",
   "themes/stars/sky.js",
   "themes/stars/stars-card.png",
   "themes/stars/stars-panel.png",
   "themes/stars/theme.css",
   "themes/thanksgiving/icon-corn.png",
   "themes/thanksgiving/icon-horn.png",
   "themes/thanksgiving/icon-lantern.png",
   "themes/thanksgiving/icon-pie.png",
   "themes/thanksgiving/icon-squash.png",
   "themes/thanksgiving/icon-turkey.png",
   "themes/thanksgiving/poster.jpg",
   "themes/thanksgiving/sky.mp4",
   "themes/thanksgiving/thanksgiving-card.png",
   "themes/thanksgiving/thanksgiving-panel.png",
   "themes/thanksgiving/theme.css",
   "themes/train/band.html",
   "themes/train/band.js",
   "themes/train/page.html",
   "themes/train/page.js",
   "themes/train/painter.js",
   "themes/train/icon-bear.png",
   "themes/train/icon-cat.png",
   "themes/train/icon-kettle.png",
   "themes/train/icon-lamp.png",
   "themes/train/icon-mug.png",
   "themes/train/icon-plant.png",
   "themes/train/kit-metro-rug-peri.png",
   "themes/train/kit-metro-rug-rose.png",
   "themes/train/kit-metro-rug-gold.png",
   "themes/train/kit-metro-rug-runner.png",
   "themes/train/kit-metro-mat-peri.png",
   "themes/train/kit-metro-mat-rose.png",
   "themes/train/kit-metro-mat-gold.png",
   "themes/train/kit-metro-mat-sage.png",
   "themes/train/kit-metro-pad-peri.png",
   "themes/train/kit-metro-pad-sage.png",
   "themes/train/kit-metro-pad-rose.png",
   "themes/train/kit-metro-pad-gold.png",
   "themes/train/kit-metro-chip-teal.png",
   "themes/train/kit-metro-chip-peri.png",
   "themes/train/kit-metro-chip-rose.png",
   "themes/train/kit-metro-chip-gold.png",
   "themes/train/kit-metro-chip-sage.png",
   "themes/train/kit-metro-label.png",
   "themes/train/kit-metro-patch-hover.png",
   "themes/train/kit-metro-patch-sel.png",
   "themes/train/kit-metro-ring.png",
   "themes/train/kit-metro-ring-on.png",
   "themes/train/kit-clouds-rug-peri.png",
   "themes/train/kit-clouds-rug-rose.png",
   "themes/train/kit-clouds-rug-gold.png",
   "themes/train/kit-clouds-rug-runner.png",
   "themes/train/kit-clouds-mat-peri.png",
   "themes/train/kit-clouds-mat-rose.png",
   "themes/train/kit-clouds-mat-gold.png",
   "themes/train/kit-clouds-mat-sage.png",
   "themes/train/kit-clouds-pad-peri.png",
   "themes/train/kit-clouds-pad-sage.png",
   "themes/train/kit-clouds-pad-rose.png",
   "themes/train/kit-clouds-pad-gold.png",
   "themes/train/kit-clouds-chip-teal.png",
   "themes/train/kit-clouds-chip-peri.png",
   "themes/train/kit-clouds-chip-rose.png",
   "themes/train/kit-clouds-chip-gold.png",
   "themes/train/kit-clouds-chip-sage.png",
   "themes/train/kit-clouds-label.png",
   "themes/train/kit-clouds-patch-hover.png",
   "themes/train/kit-clouds-patch-sel.png",
   "themes/train/kit-clouds-ring.png",
   "themes/train/kit-clouds-ring-on.png",
   "themes/train/kit-citadel-rug-peri.png",
   "themes/train/kit-citadel-rug-rose.png",
   "themes/train/kit-citadel-rug-gold.png",
   "themes/train/kit-citadel-rug-runner.png",
   "themes/train/kit-citadel-mat-peri.png",
   "themes/train/kit-citadel-mat-rose.png",
   "themes/train/kit-citadel-mat-gold.png",
   "themes/train/kit-citadel-mat-sage.png",
   "themes/train/kit-citadel-pad-peri.png",
   "themes/train/kit-citadel-pad-sage.png",
   "themes/train/kit-citadel-pad-rose.png",
   "themes/train/kit-citadel-pad-gold.png",
   "themes/train/kit-citadel-chip-teal.png",
   "themes/train/kit-citadel-chip-peri.png",
   "themes/train/kit-citadel-chip-rose.png",
   "themes/train/kit-citadel-chip-gold.png",
   "themes/train/kit-citadel-chip-sage.png",
   "themes/train/kit-citadel-label.png",
   "themes/train/kit-citadel-patch-hover.png",
   "themes/train/kit-citadel-patch-sel.png",
   "themes/train/kit-citadel-ring.png",
   "themes/train/kit-citadel-ring-on.png",
   "themes/train/kit-mesa-rug-peri.png",
   "themes/train/kit-mesa-rug-rose.png",
   "themes/train/kit-mesa-rug-gold.png",
   "themes/train/kit-mesa-rug-runner.png",
   "themes/train/kit-mesa-mat-peri.png",
   "themes/train/kit-mesa-mat-rose.png",
   "themes/train/kit-mesa-mat-gold.png",
   "themes/train/kit-mesa-mat-sage.png",
   "themes/train/kit-mesa-pad-peri.png",
   "themes/train/kit-mesa-pad-sage.png",
   "themes/train/kit-mesa-pad-rose.png",
   "themes/train/kit-mesa-pad-gold.png",
   "themes/train/kit-mesa-chip-teal.png",
   "themes/train/kit-mesa-chip-peri.png",
   "themes/train/kit-mesa-chip-rose.png",
   "themes/train/kit-mesa-chip-gold.png",
   "themes/train/kit-mesa-chip-sage.png",
   "themes/train/kit-mesa-label.png",
   "themes/train/kit-mesa-patch-hover.png",
   "themes/train/kit-mesa-patch-sel.png",
   "themes/train/kit-mesa-ring.png",
   "themes/train/kit-mesa-ring-on.png",
   "themes/train/kit-grove-rug-peri.png",
   "themes/train/kit-grove-rug-rose.png",
   "themes/train/kit-grove-rug-gold.png",
   "themes/train/kit-grove-rug-runner.png",
   "themes/train/kit-grove-mat-peri.png",
   "themes/train/kit-grove-mat-rose.png",
   "themes/train/kit-grove-mat-gold.png",
   "themes/train/kit-grove-mat-sage.png",
   "themes/train/kit-grove-pad-peri.png",
   "themes/train/kit-grove-pad-sage.png",
   "themes/train/kit-grove-pad-rose.png",
   "themes/train/kit-grove-pad-gold.png",
   "themes/train/kit-grove-chip-teal.png",
   "themes/train/kit-grove-chip-peri.png",
   "themes/train/kit-grove-chip-rose.png",
   "themes/train/kit-grove-chip-gold.png",
   "themes/train/kit-grove-chip-sage.png",
   "themes/train/kit-grove-label.png",
   "themes/train/kit-grove-patch-hover.png",
   "themes/train/kit-grove-patch-sel.png",
   "themes/train/kit-grove-ring.png",
   "themes/train/kit-grove-ring-on.png",
   "themes/train/kit-sea-rug-peri.png",
   "themes/train/kit-sea-rug-rose.png",
   "themes/train/kit-sea-rug-gold.png",
   "themes/train/kit-sea-rug-runner.png",
   "themes/train/kit-sea-mat-peri.png",
   "themes/train/kit-sea-mat-rose.png",
   "themes/train/kit-sea-mat-gold.png",
   "themes/train/kit-sea-mat-sage.png",
   "themes/train/kit-sea-pad-peri.png",
   "themes/train/kit-sea-pad-sage.png",
   "themes/train/kit-sea-pad-rose.png",
   "themes/train/kit-sea-pad-gold.png",
   "themes/train/kit-sea-chip-teal.png",
   "themes/train/kit-sea-chip-peri.png",
   "themes/train/kit-sea-chip-rose.png",
   "themes/train/kit-sea-chip-gold.png",
   "themes/train/kit-sea-chip-sage.png",
   "themes/train/kit-sea-label.png",
   "themes/train/kit-sea-patch-hover.png",
   "themes/train/kit-sea-patch-sel.png",
   "themes/train/kit-sea-ring.png",
   "themes/train/kit-sea-ring-on.png",
   "themes/train/kit-peaks-rug-peri.png",
   "themes/train/kit-peaks-rug-rose.png",
   "themes/train/kit-peaks-rug-gold.png",
   "themes/train/kit-peaks-rug-runner.png",
   "themes/train/kit-peaks-mat-peri.png",
   "themes/train/kit-peaks-mat-rose.png",
   "themes/train/kit-peaks-mat-gold.png",
   "themes/train/kit-peaks-mat-sage.png",
   "themes/train/kit-peaks-pad-peri.png",
   "themes/train/kit-peaks-pad-sage.png",
   "themes/train/kit-peaks-pad-rose.png",
   "themes/train/kit-peaks-pad-gold.png",
   "themes/train/kit-peaks-chip-teal.png",
   "themes/train/kit-peaks-chip-peri.png",
   "themes/train/kit-peaks-chip-rose.png",
   "themes/train/kit-peaks-chip-gold.png",
   "themes/train/kit-peaks-chip-sage.png",
   "themes/train/kit-peaks-label.png",
   "themes/train/kit-peaks-patch-hover.png",
   "themes/train/kit-peaks-patch-sel.png",
   "themes/train/kit-peaks-ring.png",
   "themes/train/kit-peaks-ring-on.png",
   "themes/train/lever.webp",
   "themes/train/kit-peaks-lamp.png",
   "themes/train/kit-clouds-lamp.png",
   "themes/train/kit-citadel-lamp.png",
   "themes/train/kit-mesa-lamp.png",
   "themes/train/kit-grove-lamp.png",
   "themes/train/kit-sea-lamp.png",
   "themes/train/kit-metro-lamp.png",
   "themes/train/poster.jpg",
   "themes/train/ride.json",
   "themes/train/focus-bank-1.webp",
   "themes/train/focus-bank-2.webp",
   "themes/train/focus-bankn-1.webp",
   "themes/train/focus-bankn-2.webp",
   "themes/train/focus-fire-night-far.webp",
   "themes/train/focus-fire-night-firelight.webp",
   "themes/train/focus-fire-night-front.webp",
   "themes/train/focus-fire-night-mid.webp",
   "themes/train/focus-fire-night-near.webp",
   "themes/train/focus-glint-day.webp",
   "themes/train/focus-glint.webp",
   "themes/train/focus-lake-day-far.webp",
   "themes/train/focus-lake-day-front.webp",
   "themes/train/focus-lake-day-mid.webp",
   "themes/train/focus-lake-day-mid2.webp",
   "themes/train/focus-lake-day-near.webp",
   "themes/train/focus-lake-night-far.webp",
   "themes/train/focus-lake-night-front.webp",
   "themes/train/focus-lake-night-mid.webp",
   "themes/train/focus-lake-night-mid2.webp",
   "themes/train/focus-lake-night-near.webp",
   "themes/train/focus-moon-rain.webp",
   "themes/train/focus-moon.webp",
   "themes/train/focus-puff-1.webp",
   "themes/train/focus-puff-2.webp",
   "themes/train/focus-puffn-1.webp",
   "themes/train/focus-puffn-2.webp",
   "themes/train/focus-rain-day-far.webp",
   "themes/train/focus-rain-day-front.webp",
   "themes/train/focus-rain-day-mid.webp",
   "themes/train/focus-rain-day-near.webp",
   "themes/train/focus-rain-night-far.webp",
   "themes/train/focus-rain-night-front.webp",
   "themes/train/focus-rain-night-mid.webp",
   "themes/train/focus-rain-night-near.webp",
   "themes/train/focus-sky-clear-day.webp",
   "themes/train/focus-sky-clear-night.webp",
   "themes/train/focus-sky-rain-day.webp",
   "themes/train/focus-sky-rain-night.webp",
   "themes/train/focus-sky-second-day.webp",
   "themes/train/focus-sky-second-night.webp",
   "themes/train/focus-sky-winter-day.webp",
   "themes/train/focus-sky-winter-night.webp",
   "themes/train/focus-stream-day-far.webp",
   "themes/train/focus-stream-day-front.webp",
   "themes/train/focus-stream-day-mid.webp",
   "themes/train/focus-stream-day-mid2.webp",
   "themes/train/focus-stream-day-near.webp",
   "themes/train/focus-stream-night-far.webp",
   "themes/train/focus-stream-night-front.webp",
   "themes/train/focus-stream-night-mid.webp",
   "themes/train/focus-stream-night-mid2.webp",
   "themes/train/focus-stream-night-near.webp",
   "themes/train/focus-sun-rain.webp",
   "themes/train/focus-sun.webp",
   "themes/train/focus-winter-day-far.webp",
   "themes/train/focus-winter-day-front.webp",
   "themes/train/focus-winter-day-mid.webp",
   "themes/train/focus-winter-day-mid2.webp",
   "themes/train/focus-winter-day-near.webp",
   "themes/train/focus-winter-night-far.webp",
   "themes/train/focus-winter-night-front.webp",
   "themes/train/focus-winter-night-mid.webp",
   "themes/train/focus-winter-night-mid2.webp",
   "themes/train/focus-winter-night-near.webp",
   "themes/train/grades-day-back.webp",
   "themes/train/grades-day-things.webp",
   "themes/train/grades-dusk-back.webp",
   "themes/train/grades-dusk-things.webp",
   "themes/train/grades-night-back.webp",
   "themes/train/grades-night-things.webp",
   "themes/train/grades-sunset-back.webp",
   "themes/train/grades-sunset-things.webp",
   "themes/train/room-bar.webp",
   "themes/train/room-board.webp",
   "themes/train/room-brass.webp",
   "themes/train/room-card-fire.webp",
   "themes/train/room-card-lake-night.webp",
   "themes/train/room-card-lake.webp",
   "themes/train/room-card-rain-night.webp",
   "themes/train/room-card-rain.webp",
   "themes/train/room-card-stream-night.webp",
   "themes/train/room-card-stream.webp",
   "themes/train/room-card-winter-night.webp",
   "themes/train/room-card-winter.webp",
   "themes/train/room-dark.webp",
   "themes/train/room-day-left.webp",
   "themes/train/room-day-mid.webp",
   "themes/train/room-day-near.webp",
   "themes/train/room-day-wall.webp",
   "themes/train/room-dusk-left.webp",
   "themes/train/room-dusk-mid.webp",
   "themes/train/room-dusk-near.webp",
   "themes/train/room-dusk-wall.webp",
   "themes/train/room-iron.webp",
   "themes/train/room-iron2.webp",
   "themes/train/room-night-left.webp",
   "themes/train/room-night-mid.webp",
   "themes/train/room-night-near.webp",
   "themes/train/room-night-wall.webp",
   "themes/train/room-oak.webp",
   "themes/train/room-oak2.webp",
   "themes/train/room-paper.webp",
   "themes/train/room-rust.webp",
   "themes/train/room-sunset-left.webp",
   "themes/train/room-sunset-mid.webp",
   "themes/train/room-sunset-near.webp",
   "themes/train/room-sunset-wall.webp",
   "themes/train/theme.css",
   "themes/train/train-card-dark.png",
   "themes/train/train-panel-dark.png",
   "themes/winter/ground.jpg",
   "themes/winter/icon-acorn.png",
   "themes/winter/icon-apple.png",
   "themes/winter/icon-maple.png",
   "themes/winter/icon-oak.png",
   "themes/winter/icon-pinecone.png",
   "themes/winter/icon-pumpkin.png",
   "themes/winter/poster.jpg",
   "themes/winter/sky.mp4",
   "themes/winter/theme.css",
   "themes/winter/winter-card.png",
   "themes/winter/winter-panel.png",
 ];
 const ids=catalogue.map(f=>f.id),known=new Set(ids);
 // Multitask (the desk): what the worker puts into a pane, the gate (its 'ch-pane' registration), a pane's end of the bus and its sheet
 catalogue.find(f=>f.id==='desk').files.assets=['pane-gate.js','pane-client.js','pane.css'];
 catalogue.find(f=>f.id==='pony').files.assets=['biscuit-rules/basic.json','biscuit-rules/more.json','biscuit-rules/most.json','biscuit-rules/school-language.json'];
 // The Focus room, Review deck and Grade impact are on from the start; only Developer tools waits to be switched on.
 const optIn=new Set(['developer']);
 const presets={full:ids.filter(id=>!optIn.has(id)),lite:['dashboard','planner','grades','math','arrange','tools','gpa','native-appearance','desk']};
 for(const entry of catalogue)entry.presets=[...(presets.full.includes(entry.id)?['full']:[]),...(presets.lite.includes(entry.id)?['lite']:[])];
 const unique=values=>[...new Set(Array.isArray(values)?values.filter(id=>known.has(id)):[])];
 // AI help is packaged but locked. It is a feature only after the student added the AI help add-on from the Market and
 // agreed to its notice; that page alone asks the worker for this record (background.js, 'ch-ai-notice'). Without the
 // record 'ai' is in no selection and in no list a student sees, whatever the saved choices say.
 const LOCKED='ai';
 // AI help is offered in Chrome. The Firefox package does not offer it yet (scripts/firefox-build.cjs makes this false there):
 // then no record is honoured, so nothing can turn it on, and its add-on is not installed (packs.js).
 const AI_OFFERED=true,NOT_OFFERED='AI help is not in Canvas Harness for Firefox yet.';
 function unlockRecord(value){
  if(!AI_OFFERED||!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||value.notice!==1||typeof value.acceptedAt!=='string'||value.acceptedAt.length>40||
    !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value.acceptedAt)||!Number.isFinite(Date.parse(value.acceptedAt)))
    return null;
  return {version:1,acceptedAt:value.acceptedAt,notice:1};
 }
 const unlocked=prefs=>!!unlockRecord(prefs&&typeof prefs==='object'&&!Array.isArray(prefs)?prefs.aiUnlock:null);
 // The catalogue of the first version that had these switches (3.2.0). A saved list without `seen` is taken as saved
 // against it: what came later may never have been offered to that list, so each joins it once.
 const BASELINE=Object.freeze(['dashboard','planner','grades','materials','course-hub','math','gpa','tools','customization','arrange','course-art','quick-pack','pony','motion','canvas-nav','course-nav','native-appearance','pdf','ai']);
 // What came after BASELINE and before a saved list carried `seen` (4.5.0), and is not in Lite.
 const LATER=Object.freeze(['deadline-changes','course-files','scene-themes','focus-room','review-deck','grade-impact','play','developer']);
 // The features of LATER as they joined Full, by the published version that brought them: 3.4.0, 3.5.0, 3.9.3 (the Focus
 // room, the Review deck and Grade impact were opt-in switches from 3.4.0 until then).
 const ERAS=Object.freeze([Object.freeze(['scene-themes','play']),Object.freeze(['deadline-changes','course-files']),Object.freeze(['focus-room','review-deck','grade-impact'])]);
 // What came after `seen` and is not in Lite either (Course search reads course pages by itself): an old list that did not
 // begin as Full does not gain it. Each later feature that Lite lacks is added here with the feature.
 const SINCE=Object.freeze(['course-search','dark-hours','demo-mode']);
 const needs=new Map(catalogue.map(f=>[f.id,f.needs]));
 function closure(list){
  const on=new Set(),visit=id=>{if(on.has(id)||!known.has(id))return;on.add(id);for(const dep of needs.get(id))visit(dep);};
  for(const id of list)visit(id);
  return on;
 }
 // (catalogue order: a saved value has one spelling, and callers compare them as JSON)
 const inOrder=list=>ids.filter(id=>list.includes(id));
 // (AI help and what needs it never wait in `held`, nor join a list by `seen` or the one-time repair: AI help comes on only
 //  through its notice, whatever a saved list says)
 const heldOf=value=>{
  const held={},locked=lockedIds();
  if(value&&typeof value==='object')
   for(const key of ids)if(Object.hasOwn(value,key)){const list=unique(value[key]).filter(id=>id!==key&&!locked.has(id));if(list.length)held[key]=list;}
  return held;
 };
 // Each waiting id comes on once all it needs is on; one still short waits in `held` under the first need that is off.
 // before (a switch): what was on before it. What waits under a feature this switch brought on comes back with it.
 function settleHeld(list,held,waiting,before=null){
  for(let more=true;more;){
   more=false;
   if(before){const on=closure(list);for(const key of Object.keys(held))if(on.has(key)&&!before.has(key)){waiting.push(...held[key]);delete held[key];}}
   for(const id of waiting){const on=closure(list);if(!on.has(id)&&needs.get(id).every(dep=>on.has(dep))){list.add(id);more=true;}}
  }
  const on=closure(list);
  for(const id of waiting)if(!on.has(id))(held[needs.get(id).find(dep=>!on.has(dep))]??=[]).push(id);
 }
 // `seen`: the catalogue a list was saved against. An id it lacks is new to this student and joins (Developer tools, opt-in,
 // never does). `held`: by feature, what went off with it (or a new feature that needs it), back when it is on again.
 function normalize(prefs){
  if(typeof prefs==='string')prefs={preset:prefs.toLowerCase()};
  prefs=prefs&&typeof prefs==='object'?prefs:{};
  const preset=['full','lite','custom'].includes(String(prefs.preset).toLowerCase())?String(prefs.preset).toLowerCase():'full',
   record=unlockRecord(prefs.aiUnlock),
   lock=record?{aiUnlock:record}:{};
  const custom=unique(prefs.custom??prefs.enabled??presets.full),seen=Array.isArray(prefs.seen)?new Set(prefs.seen):null;
  if(!seen&&!(prefs.held&&typeof prefs.held==='object'))return {preset,custom,...lock};
  const list=new Set(custom),held=heldOf(prefs.held),locked=lockedIds();
  if(seen)settleHeld(list,held,ids.filter(id=>!seen.has(id)&&!optIn.has(id)&&!locked.has(id)));
  const on=closure(list),kept={};
  // (what waits keeps waiting, also under a feature a pack or another feature's need put on: it comes back at that
  //  feature's own switch)
  for(const key of ids){const waiting=held[key]?.filter(id=>!on.has(id));if(waiting?.length)kept[key]=inOrder(waiting);}
  return {preset,custom:[...list],...(Object.keys(kept).length?{held:kept}:{}),...(seen?{seen:[...ids]}:{}),...lock};
 }
 const legacy=prefs=>!!prefs&&typeof prefs==='object'&&!Array.isArray(prefs.seen)&&Array.isArray(prefs.custom??prefs.enabled);
 // How a list saved before `seen` began and what was switched in it since, read from its order: a list began in catalogue
 // order, and a feature switched on went to its end. So a feature standing after one the catalogue lists later was put
 // there by a switch (`again`); what still stands in order is the `run`. Whether the list began as Full is a judgment on
 // that run. In a list that began as Lite a feature Lite lacks is in the run only if it was switched on while everything
 // the catalogue lists after it was off, and one of Lite's own stands after it only if that was switched off and on
 // later. So it began as Full when two of Lite's features stand after one Lite lacks, or when four that Lite lacks
 // stand in order among Lite's (before the last of Lite's in the catalogue). Less than that is read as not Full: such a
 // list gains nothing it did not ask for (a student can still press Full).
 function begun(raw){
  const at=new Map(ids.map((id,i)=>[id,i])),lite=closure(presets.lite),run=[],again=new Set();
  let top=-1;
  for(const id of unique(raw)){if(at.get(id)<top)again.add(id);else{top=at.get(id);run.push(id);}}
  const last=Math.max(...[...lite].map(id=>at.get(id))),first=run.findIndex(id=>!lite.has(id));
  const after=first<0?0:run.slice(first+1).filter(id=>lite.has(id)).length,among=run.filter(id=>!lite.has(id)&&at.get(id)<last).length;
  return {again,lite,run,full:after>=2||among>=4};
 }
 // What a list that began as Full was offered besides BASELINE: everything that joined Full before lists carried `seen`.
 // Its age cannot be read from the list (with the newest three switched off, a list of 4.2.0 looks like one of 3.5.0), and
 // the version before this one showed each of them as a switch standing at off. So what it lacks was left off, and stays off.
 const offered=()=>ERAS.flat();
 // One time, for a list that began as Full: the old switch took off what needed a feature and put only the feature back.
 // What needs a feature that was switched on again, is off and has the rest of what it needs comes back, and so on down.
 // Never Developer tools (opt-in), nor AI help or what needs it (locked), nor a feature the list was never offered (`seen`
 // brings those). had: what it was offered.
 function lost(raw,again,had=BASELINE){
  const on=closure(unique(raw)),old=new Set(had),locked=lockedIds(),back=[];
  again=new Set(again);
  for(let more=again.size>0;more;){
   more=false;
   for(const f of catalogue)
    if(!on.has(f.id)&&!optIn.has(f.id)&&!locked.has(f.id)&&old.has(f.id)&&f.needs.some(dep=>again.has(dep))&&f.needs.every(dep=>on.has(dep))){
     on.add(f.id);
     again.add(f.id);
     back.push(f.id);
     more=true;
    }
  }
  return back;
 }
 // A saved choice as a writer takes it up. A list without `seen` that began as Full is read as saved against BASELINE and
 // what else its run shows it was offered (the features that came after that join it once; one it was offered and
 // lacks was switched off, and stays off) and by the old switch (what that dropped comes back once), whichever of
 // Full, Lite or Custom is chosen now: the list is kept for the day Custom is. Any other old list never had the later
 // features to lose: it is read as saved against BASELINE, LATER and SINCE (fixed lists, so the answer does not depend on
 // the catalogue of the day it is read), which leaves what Lite itself has gained since as new; and of what the old
 // switch dropped only Lite's own features come back.
 const taken=prefs=>{
  if(!legacy(prefs))return normalize(prefs);
  const raw=prefs.custom??prefs.enabled,{again,lite,run,full}=begun(raw);
  if(!full)return normalize({...prefs,custom:[...unique(raw),...lost(raw,again).filter(id=>lite.has(id))],seen:[...BASELINE,...LATER,...SINCE]});
  const had=offered(),back=lost(raw,again,[...BASELINE,...had]),on=closure([...unique(raw),...back]);
  // (an offered feature that is off with a feature it needs went off with that one, by the old switch: it is not counted
  //  as switched off, and waits under it)
  return normalize({...prefs,custom:[...unique(raw),...back],seen:[...BASELINE,...had.filter(id=>needs.get(id).every(dep=>on.has(dep)))]});
 };
 // The worker's step when it first reads the saved choice, for a custom list saved before `seen` existed; null when there
 // is nothing to write.
 function upgrade(saved){return legacy(saved)&&normalize(saved).preset==='custom'?taken(saved):null;}
 // As every writer saves a choice: `seen` is this catalogue.
 function forSave(prefs){return normalize({...taken(prefs),seen:ids});}
 // A feature a Market pack brings (install, Use): on, with what it needs, and nothing more. What waits under a need stays
 // waiting, so taking the pack off again leaves the choice as it was before the pack.
 function add(prefs,id){
  const clean=taken(prefs),custom=clean.preset==='custom';
  return normalize({preset:'custom',custom:[...(custom?clean.custom:resolve(clean).enabled),id],...(custom&&clean.held?{held:clean.held}:{}),seen:ids});
 }
 // A Market pack taken off: its feature leaves the list. under: the features it waited under when the pack came. If one
 // of them is on without it now, it stays (the switch that brought that one on would have brought it too); otherwise it
 // waits under them again, so the list is as it was before the pack. Under Full or Lite a feature the preset has leaves
 // it, which makes the list Custom; one the preset lacks only leaves the Custom list kept behind the preset.
 function drop(prefs,id,under=[]){
  const clean=taken(prefs),custom=clean.preset==='custom',preset=custom?[]:resolve(clean).enabled;
  if(preset.includes(id))return normalize({preset:'custom',custom:preset.filter(item=>item!==id),seen:ids});
  if(!custom&&!Array.isArray(prefs?.custom??prefs?.enabled))return forSave(prefs);
  const list=new Set(clean.custom),held=heldOf(clean.held),was=unique(under).filter(key=>key!==id);
  if(list.delete(id)){
   const now=closure(list);
   if(was.some(key=>now.has(key)))list.add(id);
   else if(!now.has(id))for(const key of was)held[key]=[...(held[key]||[]),id];
  }
  // (off already: it went off with a feature switched off while the pack was there. If it waited under nothing before
  //  the pack, it was simply off then, and it waits under nothing now)
  else if(!was.length)for(const key of Object.keys(held))held[key]=held[key].filter(item=>item!==id);
  return normalize({...clean,custom:[...list],held,seen:ids});
 }
 // A switch flipped by the student. Off: what went off with it (and was on) is held under it. On: what is held under it,
 // or under a need it brings on, comes back. Nothing switched off by hand comes back this way, and AI help never does.
 function toggle(prefs,id,on){
  // (from Full or Lite the list is the preset's, and what the stored Custom list held is not this list's)
  const clean=taken(prefs),custom=clean.preset==='custom',was=new Set(resolve(clean).enabled),list=new Set(custom?clean.custom:was),held=custom?heldOf(clean.held):{};
  if(on){const before=closure(list);before.delete(id);list.add(id);settleHeld(list,held,[],before);}
  else{
   const off=new Set([id]);for(let size=0;size!==off.size;){size=off.size;for(const f of catalogue)if(f.needs.some(dep=>off.has(dep)))off.add(f.id);}
   for(const item of off)list.delete(item);
   // (also what was on only because something that went needed it: Course artwork, kept on by Local artwork packs alone)
   const now=closure(list),went=ids.filter(item=>item!==id&&was.has(item)&&!now.has(item));if(went.length)held[id]=[...(held[id]||[]),...went];
  }
  return normalize({preset:'custom',custom:[...list],held,seen:ids});
 }
 // Every ordinary write keeps the record it found and never makes one.
 function carry(next,before){
  const clean=normalize(next),record=unlockRecord(before&&typeof before==='object'?before.aiUnlock:null);
  delete clean.aiUnlock;
  return record?{...clean,aiUnlock:record}:clean;
 }
 // Turning AI help off, or removing its add-on, locks it again: the record goes and 'ai' leaves the saved choices.
 function lockAI(prefs){
  const clean=normalize(prefs);
  delete clean.aiUnlock;
  clean.custom=clean.custom.filter(id=>id!==LOCKED);
  return clean;
 }
 // The notice's Agree: the record, and AI help on (a Lite choice becomes Custom with AI help added).
 function unlockAI(prefs,acceptedAt=new Date().toISOString()){
  const record=unlockRecord({version:1,acceptedAt,notice:1});if(!record)throw Error(AI_OFFERED?'Invalid acceptance time.':NOT_OFFERED);
  const clean=forSave(prefs);
  delete clean.aiUnlock;
  if(clean.preset==='custom')clean.custom=unique([...clean.custom,LOCKED]);
  else if(!presets[clean.preset].includes(LOCKED)){
   const open=resolve({...clean,aiUnlock:record}).enabled;
   clean.preset='custom';clean.custom=unique([...open,LOCKED]);delete clean.held;
  }
  return {...clean,aiUnlock:record};
 }
 // A write that leaves AI help off (its switch, a switch it needs, or a preset without it) locks it again: AI help is
 // unlocked exactly while it is on, and coming back to it goes through the notice again.
 function settle(next,before){
  const out=carry(forSave(next),before);
  return out.aiUnlock&&!resolve(out).enabled.includes(LOCKED)?lockAI(out):out;
 }
 function lockedIds(){
  const out=new Set([LOCKED]);let size;
  do{size=out.size;for(const row of catalogue)if(row.needs.some(id=>out.has(id)))out.add(row.id);}while(size!==out.size);
  return out;
 }
 // The preferences as they hold while Canvas Harness is switched off on Canvas (on===false), or as they are. The mark
 // keeps the student's choice (and the AI help record) underneath, for the day it is switched on again.
 function forSwitch(prefs,on){
  const own=prefs&&typeof prefs==='object'&&!Array.isArray(prefs)?{...prefs}:{...normalize(prefs)};
  if(on===false)own.off=true;else delete own.off;
  return own;
 }
 const marked=prefs=>!!prefs&&typeof prefs==='object'&&prefs.off===true;
 function resolve(prefs){
  // Switched off on Canvas: nothing is selected, not even the core files.
  if(marked(prefs))return {preset:normalize(prefs).preset,enabled:[],aiUnlocked:false,js:[],css:[],startupJS:[],off:true};
  const clean=normalize(prefs),selected=new Set(),visit=id=>{
   if(selected.has(id)||!known.has(id))return;
   selected.add(id);for(const dep of catalogue.find(f=>f.id===id).needs)visit(dep);
  };
  for(const id of clean.preset==='custom'?clean.custom:presets[clean.preset])visit(id);
  const open=unlocked(clean);
  if(!open)for(const id of lockedIds())selected.delete(id);
  const enabled=ids.filter(id=>selected.has(id));
  const files={js:new Set(core.js),css:new Set(core.css)};
  for(const f of catalogue)if(selected.has(f.id))for(const type of ['js','css'])for(const file of f.files[type])files[type].add(file);
  if(selected.has('customization'))for(const file of ['planner-model.js','pet-art.js','agent-clock.js','pony-ask.js'])files.js.add(file);
  const cssOrder=[...new Set([...startupCSS,...dashboardCSS,...catalogue.flatMap(f=>f.files.css)])];
  return {preset:clean.preset,enabled,aiUnlocked:open,js:order.filter(f=>files.js.has(f)),css:cssOrder.filter(f=>files.css.has(f)),startupJS:selected.has('motion')?['startup-art.js']:[]};
 }
 function readHint(){
  try{
   const value=JSON.parse(root.localStorage.getItem(HINT));
   if(value&&(typeof value==='object'||typeof value==='string'))return value;
  }catch{} // Unavailable, absent or malformed hints use extension storage instead.
 }
 const hint=readHint();
 // This page's switch: from its hint until the storage read (or the worker) says otherwise. lastPrefs is the add-on
 // choice the page was last given, never marked off: switched on again, it is what comes back.
 let switchedOff=false;try{switchedOff=root.localStorage?.getItem(OFFHINT)==='1';}catch{}
 // Switched off on this assignment's pages only (site.js pageOff, the switch on those pages): this document selects
 // nothing, as when switched off everywhere, while what the student chose stays as it is for every other page.
 function here(){try{return root.ReserveSite?.pageOff?.(root.location)===true;}catch{return false;}}
 const forPage=prefs=>switchedOff||here()?forSwitch(prefs,false):prefs;
 // Multitask (the desk): a side of Split (a pane, site.js pane()) is a whole second Canvas Harness in the tab's look, so only
 // what is once per tab stays off there, not started at all: Canvas's own menu (the tab's, at the window's edge), the desk
 // itself, and the pet (it lives in the tab's own side and never runs twice). Help and the hand-in celebration work in a side
 // as on the tab's page: the worker checks the side for each of their requests (background.js sideDocument), and what Help
 // does by itself starts from the tab's page only. A pane never writes the first-frame hints either: Canvas's site storage is
 // shared with the top page, and the pane's selection would be the top page's next first frame. paned(selection) answers for
 // this document; the worker, which cannot ask site.js about a sender, passes force=true for a verified pane document. Their
 // files go with them (each file has one owner), so a pane's files leave them out.
 const PANE_OFF=Object.freeze(['canvas-nav','desk','pony']);
 // ('arrange' stays on in a pane: Home's board grid is worked out by workspace-arrange.js, and without it Home in a pane
 //  fell into one narrow column under a frame round the whole board, the frames spike's defect; it saves nothing by itself)
 // Off with them: every feature that needs one that is off (none does today), except PANE_KEEP: the GPA calculator
 // keeps its Home and Grades parts, and screen sharing (demo-mode) must mask the scores a pane shows as on the top page.
 const PANE_KEEP=Object.freeze(['gpa','demo-mode']);
 function paneOffIds(){
  const off=new Set(PANE_OFF);
  for(let more=true;more;){more=false;for(const f of catalogue)if(!off.has(f.id)&&!PANE_KEEP.includes(f.id)&&f.needs.some(id=>off.has(id))){off.add(f.id);more=true;}}
  return [...off];
 }
 const inPane=()=>{try{return root.ReserveSite?.pane?.()===true;}catch{return false;}};
 function paned(selection,force=inPane()){
  if(force!==true||!selection||typeof selection!=='object'||!Array.isArray(selection.enabled))return selection;
  const off=new Set(paneOffIds()),dropped=file=>catalogue.some(f=>off.has(f.id)&&(f.files.js.includes(file)||f.files.css.includes(file)));
  const keep=list=>Array.isArray(list)?list.filter(file=>!dropped(file)):list;
  return {...selection,enabled:selection.enabled.filter(id=>!off.has(id)),js:keep(selection.js),css:keep(selection.css),startupJS:keep(selection.startupJS)};
 }
 let current=paned(resolve(forPage(hint))),earlySelection,revision=0,lastPrefs=hint;
 const earlyEffects=[],applied=new Set();
 // What this page would select with its own switch on (the page switch shows itself by it).
 const chosenNow=()=>here()?resolve(switchedOff?forSwitch(lastPrefs,false):lastPrefs):current;
 // (the menu's first-frame hint belongs to every page: off on one page keeps it)
 // (never from a pane of the desk: the hint is the tab's, and a pane runs without the menu)
 function clearNavHint(){if(!inPane()&&!chosenNow().enabled.includes('canvas-nav'))try{root.localStorage?.removeItem('reserve:navEarly');}catch{}}
 clearNavHint();
 function mirrorSwitch(){
  if(inPane())return;
  try{if(switchedOff)root.localStorage?.setItem(OFFHINT,'1');else if(root.localStorage?.getItem(OFFHINT)!==null)root.localStorage.removeItem(OFFHINT);}catch{}
 }
 // Preferences marked off switch this page off; unmarked ones change only the choice, never the switch (the start-up's
 // own read of the saved choice cannot turn a switched-off page back on).
 function apply(prefs){
  if(marked(prefs)){if(!switchedOff){switchedOff=true;mirrorSwitch();}prefs=forSwitch(prefs,true);}
  lastPrefs=prefs;
  const motionWasEnabled=current.enabled.includes('motion');
  revision++;current=paned(resolve(forPage(prefs)));clearNavHint();
  const motionChanged=motionWasEnabled!==current.enabled.includes('motion');
  // The stored hint can differ from the worker's document-specific selection.
  // Revisit all prepaint effects in registration order (art before course menu).
  for(const effect of earlyEffects)effect(current,motionChanged);
  for(const fn of applied)try{fn(current);}catch{}
  return current;
 }
 // The page switch was pressed (here or in another tab): the same preferences again, for this page as it now stands.
 function refresh(){return apply(lastPrefs);}
 // (told after every change of this document's selection: the page switch follows "On Canvas" with it)
 function onApply(fn){applied.add(fn);return ()=>applied.delete(fn);}
 // The switch changed (the loader hears it; the storage read and the worker's reply confirm it): what was started early
 // stops, or starts, at once, with the last choice this page was given.
 function setSwitch(on,prefs=lastPrefs){switchedOff=on===false;mirrorSwitch();return apply(prefs);}
 function enabled(id){return current.enabled.includes(id);}
 // The features a student may see: AI help only once it is unlocked (by the saved choice given, else this page's).
 function aiUnlocked(prefs){return prefs===undefined?current.aiUnlocked===true:unlocked(normalize(prefs));}
 function listed(prefs){const open=aiUnlocked(prefs);return catalogue.filter(f=>open||!lockedIds().has(f.id));}
 // `running`: the effect was already started before it was handed over (Edge ran its file first), so a selection without
 // it stops it at once (a page switched off here, or "On Canvas" off) instead of taking it for not yet started.
 function early(id,start,stop,{running=false}={}){
  let started=running===true;
  const reconcile=(selection,motionChanged=false)=>{
   if(selection.enabled.includes(id)){
    if(!started){started=true;start();}
    // Navigation computes its motion flag from the current feature selection
    // at startup; refresh through the original lifecycle when Motion changes.
    else if(motionChanged&&(id==='canvas-nav'||id==='course-nav')){stop?.();start();}
   }
   else if(started){started=false;stop?.();}
  };
  earlyEffects.push(reconcile);
  if(earlyEffects.length===1)watchLoad();
  if(!root.document||!root.chrome?.storage?.local){reconcile(current);return;}
  // The synchronous hint only guesses the first frame. Every document confirms
  // it, even if no Canvas tab was open when extension preferences last changed.
  if(hint!==undefined)reconcile(current);
  // One read and ordered callbacks: course-nav-art must exist before course-nav.
  if(!earlySelection){
   const reading=revision;
   let previousHint;try{previousHint=root.localStorage.getItem(HINT);}catch{}
   // The saved choice and the "On Canvas" switch (a switch that cannot be read leaves this page as its hint said).
   const local=()=>root.chrome.storage.local,both=()=>Promise.all([local().get(KEY),Promise.resolve().then(()=>local().get(ON)).catch(()=>null)]);
   earlySelection=Promise.resolve().then(both).then(([saved,switched])=>{
    const selection=revision!==reading?current:switched?setSwitch(switched[ON]!==false,saved?.[KEY]):apply(saved?.[KEY]);
    // An onChanged listener may already have mirrored a newer preference. While switched off the selection is empty:
    // the hint keeps what the student chose, for the day Canvas Harness is on again.
    try{
      if(!inPane()&&!selection.off&&root.localStorage.getItem(HINT)===previousHint)
        root.localStorage.setItem(HINT,JSON.stringify({preset:selection.preset,enabled:selection.enabled}));
    }catch{}
    return selection;
   },()=>current);
  }
  return earlySelection.then(reconcile);
 }
 // The worker can retain a page's selection across service-worker restarts,
 // so its reply is authoritative even after chrome.storage's early read.
 let confirmedLoad;
 function watchLoad(){
  if(root.ReserveSite?.vanillaPage?.(root.location))return;
  root.document?.addEventListener?.('reserve:features-ready',()=>{
  const load=root.ReserveFeatureLoad;
  if(!load||load===confirmedLoad)return;
  confirmedLoad=load;
  Promise.resolve(load).then(reply=>{
   if(!reply?.ok||typeof reply.preset!=='string'||!Array.isArray(reply.enabled))return;
   // Switched off: the reply's empty list is not the student's choice, which stays for the day it is on again.
   if(reply.off===true)setSwitch(false);
   else setSwitch(true,{preset:reply.preset,enabled:reply.enabled,...(reply.aiUnlock?{aiUnlock:reply.aiUnlock}:{})});
  }).catch(()=>{});
  });
 }
 const owner=new Map(catalogue.flatMap(f=>[...f.files.js,...f.files.css].map(file=>[file,f.id])));
 function filterFiles(files){return files.filter(file=>!owner.has(file)||enabled(owner.get(file)));}
 function workspace(name){
  const need={home:'dashboard',work:'dashboard',assignments:'dashboard',plan:'planner',grades:'grades',materials:'materials',hub:'course-hub',inbox:'course-hub',calendar:'course-hub'}[name];
  if(need&&enabled(need))return name;
  return enabled('dashboard')?'work':null;
 }
 // All feature writers use the worker queue, including the popup and Biscuit.
 // Market uses run only around its final read/delta/publication, never a fetch.
 let featureWrites=Promise.resolve(),serving=false;
 function run(fn){const result=featureWrites.catch(()=>{}).then(fn);featureWrites=result.catch(()=>{});return result;}
 const conflict=()=>Object.assign(Error('Features have changed since then. Your newer choices are kept.'),{code:'feature-conflict'});
 function command(before,request,keepPony){
  if(!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['id','on','preset'].includes(k)))throw Error('Invalid feature choice.');
  if(request.id?!known.has(request.id)||typeof request.on!=='boolean'||request.preset!==undefined:!['full','lite'].includes(request.preset)||request.on!==undefined)
    throw Error('Invalid feature choice.');
  let next;
  if(request.id===LOCKED&&request.on&&!unlocked(before))throw Error('Invalid feature choice.');
  if(request.id){
   if(keepPony&&request.id==='pony'&&!request.on)throw Error('The Pony switch is in the extension popup → Pony.');
   next=settle(toggle(before,request.id,request.on),before);
  }else next=settle({...before,preset:request.preset},before);
  if(keepPony&&request.id&&!resolve(next).enabled.includes('pony'))throw Error('That also turns Biscuit off. Use Make it yours Features for that switch.');
  return next;
 }
 async function mutate(message){return run(async()=>{
  const local=root.chrome.storage.local,before=normalize((await local.get(KEY))[KEY]);
  if(Object.hasOwn(message,'expected')&&JSON.stringify(before)!==JSON.stringify(normalize(message.expected)))throw conflict();
  const value=message.op==='change'?command(before,message.request,message.keepPony===true):settle(message.value,before);
  await local.set({[KEY]:value});return {before,value};
 });}
 async function sendWrite(message){
  if(typeof root.importScripts==='function'||!root.chrome?.runtime?.id||!root.chrome.runtime.sendMessage)return mutate(message);
  const reply=await root.chrome.runtime.sendMessage({type:'ch-feature-write',...message});
  if(!reply?.ok)throw Object.assign(Error(reply?.error||'Features could not be saved. Reload Canvas Harness.'),{code:reply?.code});return reply;
 }
 async function write(value,options={}){return (await sendWrite({op:'set',value,...(Object.hasOwn(options,'expected')?{expected:options.expected}:{})})).value;}
 const change=(request,{keepPony=false}={})=>sendWrite({op:'change',request,keepPony});
 function serveWrites({ready=()=>Promise.resolve()}={}){
  if(serving||!root.chrome?.runtime?.onMessage?.addListener)return;serving=true;
  root.chrome.runtime.onMessage.addListener((message,sender,reply)=>{
   if(message?.type!=='ch-feature-write')return;
   (async()=>{
    await ready();const runtime=root.chrome.runtime;
    let trusted=sender?.id===runtime.id&&!sender.tab&&sender.url===runtime.getURL('popup.html');
    if(!trusted&&sender?.id===runtime.id&&sender.frameId===0&&Number.isInteger(sender.tab?.id)&&typeof sender.url==='string'){
     try{const url=new URL(sender.url);trusted=url.protocol==='https:'&&!url.username&&!url.password&&root.ReserveSite?.supported(url.origin)===true;}catch{}
    }
    if(!trusted)throw Error('Invalid feature writer.');
    if(!['set','change'].includes(message.op)||
      Object.keys(message).some(k=>!['type','op','value','expected','request','keepPony'].includes(k))||
      message.op==='set'&&(!message.value||typeof message.value!=='object'||Array.isArray(message.value)))
      throw Error('Invalid feature choice.');
    return {ok:true,...await mutate(message)};
   })().then(reply,error=>reply({ok:false,error:String(error?.message||'Features could not be saved.'),...(error?.code?{code:error.code}:{})}));return true;
  });
 }
 const api={
   KEY,
   HINT,
   ON,
   OFFHINT,
   forSwitch,
   setSwitch,
   refresh,
   onApply,
   here,
   catalogue,
   presets,
   PANE_OFF,
   PANE_KEEP,
   paneOffIds,
   paned,
   core,
   order,
   staticJS,
   dashboardCSS,
   startupCSS,
   nativeCSS,
   normalize,
   BASELINE,
   LATER,SINCE,
   ERAS,
   upgrade,
   forSave,
   toggle,
   add,
   drop,
   resolve,
   carry,
   settle,
   lockAI,
   unlockAI,
   aiUnlocked,
   aiOffered:AI_OFFERED,
   aiNotOffered:AI_OFFERED?'':NOT_OFFERED,
   listed,
   apply,
   enabled,
   early,
   filterFiles,
   workspace,
   run,
   write,
   change,
   serveWrites,
   get earlyReady(){
   return earlySelection;
 },get current(){return current;},get chosen(){return chosenNow();}};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{
  root.ReserveFeatures=api;
  // Edge ran canvas-nav.js (second group) first: its menu, already started, enters the selection here as running, so a
  // page switched off here or "On Canvas" off stops it now and whenever either changes later.
  const late=root.ReserveCanvasNavLate;if(late){delete root.ReserveCanvasNavLate;early('canvas-nav',late.load,late.stop,{running:true});}
  // The course's own menu the same way; and Canvas's pages in the dark, which have waited for this list to draw their first frame.
  const course=root.ReserveCourseNavLate;if(course){delete root.ReserveCourseNavLate;early('course-nav',course.load,course.stop,{running:true});}
  const dark=root.ReserveDarkPagesLate;if(dark){delete root.ReserveDarkPagesLate;dark();}
 }
})(globalThis);

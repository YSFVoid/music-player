export type Language = 'en' | 'fr' | 'ar';

export const TRANSLATIONS = {
  en: {
    // Navigation
    home: 'Home',
    search: 'Search',
    library: 'Library',
    settings: 'Settings',

    // Home Screen
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    myReplay: 'My Replay',
    hoursListened: 'hours listened',
    topTrack: 'Top',
    startListening: 'Start listening to track your stats!',
    recentlyPlayed: 'Recently Played',
    favorites: 'Favorites',
    playlists: 'Playlists',
    download: 'Download',
    importMp3: 'Import MP3',
    libraryEmpty: 'Your library is empty',
    libraryEmptySubtitle: 'Download songs from YouTube or import your MP3 files',

    // Library Screen
    all: 'All',
    downloaded: 'Downloaded',
    searchTracks: 'Search tracks...',
    newPlaylist: 'New Playlist',
    addToPlaylist: 'Add to Playlist',
    editTags: 'Edit Tags',
    delete: 'Delete',
    cancel: 'Cancel',
    create: 'Create',
    import: 'Import',
    noPlaylistsFound: 'No playlists found',
    createPlaylistNamePlaceholder: 'Playlist name',

    // Playlist Details
    play: 'Play',
    shuffle: 'Shuffle',
    addSongs: 'Add Songs',
    deletePlaylist: 'Delete Playlist',
    deletePlaylistConfirm: 'Are you sure you want to delete this playlist?',
    playlistEmpty: 'This playlist is empty',
    playlistEmptySubtitle: 'Tap the button below to add songs from your library.',
    addSongsToPlaylist: 'Add Songs to Playlist',
    tracksCount: 'tracks',
    trackCount: 'track',

    // Search Screen
    searchPlaceholder: 'Search or paste YouTube link...',
    downloadSelected: 'Download {count} selected',
    tracksDownloaded: 'tracks downloaded!',
    searchEmpty: 'Search for a song or paste a YouTube link',
    inLibrary: 'In Library',

    // Player & Queue
    upNext: 'Up Next',
    clearQueue: 'Clear',
    sleepTimer: 'Sleep Timer',
    sleepOff: 'Off',
    endOfTrack: 'End of Track',
    lyrics: 'Lyrics',
    noLyricsFound: 'No synced lyrics found for this track',
    playbackSpeed: 'Speed',

    // Library Sort
    sortRecent: 'Recent',
    sortTitle: 'Title',
    sortArtist: 'Artist',
    sortPlays: 'Most Played',

    // Storage
    storageSection: 'Storage',
    cleanOrphans: 'Clean Unused Files',

    // Settings Screen
    settingsTitle: 'Settings',
    done: 'Done',
    profileSection: 'Profile',
    changePhoto: 'Change Photo',
    removePhoto: 'Remove Photo',
    displayName: 'Display Name',
    saveChanges: 'Save Changes',
    appearanceSection: 'Appearance',
    toneGradient: 'Tone Gradient',
    languageSection: 'Language',
    creditsSection: 'Credits & Developer',
    developedBy: 'Developed By Ysf',
    developerRole: 'Lead Architect & Designer',
    appVersion: 'Version 1.0.0 (Release Edition)',
    craftsmanshipTag: 'Crafted with passion for pure sound & glass aesthetics.',
  },
  fr: {
    // Navigation
    home: 'Accueil',
    search: 'Recherche',
    library: 'Bibliothèque',
    settings: 'Paramètres',

    // Home Screen
    goodMorning: 'Bonjour',
    goodAfternoon: 'Bon après-midi',
    goodEvening: 'Bonsoir',
    myReplay: 'Mon Replay',
    hoursListened: "d'écoute",
    topTrack: 'Top',
    startListening: 'Commence à écouter pour voir tes stats !',
    recentlyPlayed: 'Écoutés récemment',
    favorites: 'Coups de cœur',
    playlists: 'Playlists',
    download: 'Télécharger',
    importMp3: 'Importer MP3',
    libraryEmpty: 'Votre bibliothèque est vide',
    libraryEmptySubtitle: 'Téléchargez des morceaux de YouTube ou importez vos MP3',

    // Library Screen
    all: 'Tous',
    downloaded: 'Téléchargés',
    searchTracks: 'Rechercher des morceaux...',
    newPlaylist: 'Nouvelle playlist',
    addToPlaylist: 'Ajouter à une playlist',
    editTags: 'Modifier les tags',
    delete: 'Supprimer',
    cancel: 'Annuler',
    create: 'Créer',
    import: 'Importer',
    noPlaylistsFound: 'Aucune playlist trouvée',
    createPlaylistNamePlaceholder: 'Nom de la playlist',

    // Playlist Details
    play: 'Lire',
    shuffle: 'Aléatoire',
    addSongs: 'Ajouter',
    deletePlaylist: 'Supprimer la playlist',
    deletePlaylistConfirm: 'Voulez-vous vraiment supprimer cette playlist ?',
    playlistEmpty: 'Cette playlist est vide',
    playlistEmptySubtitle: 'Appuyez ci-dessous pour ajouter des morceaux.',
    addSongsToPlaylist: 'Ajouter des morceaux',
    tracksCount: 'morceaux',
    trackCount: 'morceau',

    // Search Screen
    searchPlaceholder: 'Rechercher ou coller un lien YouTube...',
    downloadSelected: 'Télécharger {count} sélectionnés',
    tracksDownloaded: 'morceaux téléchargés !',
    searchEmpty: 'Recherchez un morceau ou collez un lien YouTube',
    inLibrary: 'Dans la biblio',

    // Player & Queue
    upNext: 'À suivre',
    clearQueue: 'Vider',
    sleepTimer: 'Minuteur',
    sleepOff: 'Désactivé',
    endOfTrack: 'Fin du morceau',
    lyrics: 'Paroles',
    noLyricsFound: 'Aucune parole synchronisée trouvée',
    playbackSpeed: 'Vitesse',

    // Library Sort
    sortRecent: 'Récents',
    sortTitle: 'Titre',
    sortArtist: 'Artiste',
    sortPlays: 'Plus écoutés',

    // Storage
    storageSection: 'Stockage',
    cleanOrphans: 'Nettoyer fichiers inutilisés',

    // Settings Screen
    settingsTitle: 'Paramètres',
    done: 'OK',
    profileSection: 'Profil',
    changePhoto: 'Changer la photo',
    removePhoto: 'Supprimer la photo',
    displayName: "Nom d'affichage",
    saveChanges: 'Enregistrer',
    appearanceSection: 'Apparence',
    toneGradient: 'Dégradé de ton',
    languageSection: 'Langue',
    creditsSection: 'Crédits & Développeur',
    developedBy: 'Developed By Ysf',
    developerRole: 'Architecte Principal & Designer',
    appVersion: 'Version 1.0.0 (Édition Finale)',
    craftsmanshipTag: 'Conçu avec passion pour le son pur et le verre dépoli.',
  },
  ar: {
    // Navigation
    home: 'الرئيسية',
    search: 'بحث',
    library: 'المكتبة',
    settings: 'الإعدادات',

    // Home Screen
    goodMorning: 'صباح الخير',
    goodAfternoon: 'مساء الخير',
    goodEvening: 'مساء الخير',
    myReplay: 'إحصائياتي',
    hoursListened: 'ساعات استماع',
    topTrack: 'الأكثر استماعاً',
    startListening: 'ابدأ الاستماع لتسجيل إحصائياتك!',
    recentlyPlayed: 'تم تشغيلها مؤخراً',
    favorites: 'المفضلة',
    playlists: 'قوائم التشغيل',
    download: 'تحميل',
    importMp3: 'استيراد MP3',
    libraryEmpty: 'مكتبتك فارغة',
    libraryEmptySubtitle: 'حمل أغاني من يوتيوب أو استورد ملفات MP3',

    // Library Screen
    all: 'الكل',
    downloaded: 'المحملة',
    searchTracks: 'بحث في الأغاني...',
    newPlaylist: 'قائمة جديدة',
    addToPlaylist: 'إضافة إلى قائمة',
    editTags: 'تعديل المعلومات',
    delete: 'حذف',
    cancel: 'إلغاء',
    create: 'إنشاء',
    import: 'استيراد',
    noPlaylistsFound: 'لا توجد قوائم تشغيل',
    createPlaylistNamePlaceholder: 'اسم قائمة التشغيل',

    // Playlist Details
    play: 'تشغيل',
    shuffle: 'عشوائي',
    addSongs: 'إضافة أغاني',
    deletePlaylist: 'حذف القائمة',
    deletePlaylistConfirm: 'هل أنت متأكد من رغبتك في حذف هذه القائمة؟',
    playlistEmpty: 'هذه القائمة فارغة',
    playlistEmptySubtitle: 'اضغط الزر أدناه لإضافة أغاني من مكتبتك.',
    addSongsToPlaylist: 'إضافة أغاني إلى القائمة',
    tracksCount: 'أغاني',
    trackCount: 'أغنية',

    // Search Screen
    searchPlaceholder: 'ابحث أو الصق رابط يوتيوب...',
    downloadSelected: 'تحميل {count} محددة',
    tracksDownloaded: 'تم تحميل الأغاني بنجاح!',
    searchEmpty: 'ابحث عن أغنية أو الصق رابط يوتيوب',
    inLibrary: 'في المكتبة',

    // Player & Queue
    upNext: 'التالي',
    clearQueue: 'مسح',
    sleepTimer: 'مؤقت النوم',
    sleepOff: 'إيقاف',
    endOfTrack: 'نهاية الأغنية',
    lyrics: 'الكلمات',
    noLyricsFound: 'لم يتم العثور على كلمات متزامنة',
    playbackSpeed: 'السرعة',

    // Library Sort
    sortRecent: 'الأحدث',
    sortTitle: 'العنوان',
    sortArtist: 'الفنان',
    sortPlays: 'الأكثر تشغيلاً',

    // Storage
    storageSection: 'التخزين',
    cleanOrphans: 'تنظيف الملفات غير المستخدمة',

    // Settings Screen
    settingsTitle: 'الإعدادات',
    done: 'تم',
    profileSection: 'الملف الشخصي',
    changePhoto: 'تغيير الصورة',
    removePhoto: 'إزالة الصورة',
    displayName: 'اسم العرض',
    saveChanges: 'حفظ التعديلات',
    appearanceSection: 'المظهر',
    toneGradient: 'تدرج الألوان',
    languageSection: 'اللغة',
    creditsSection: 'الحقوق والمطور',
    developedBy: 'Developed By Ysf',
    developerRole: 'المطور والمصمم الرئيسي',
    appVersion: 'الإصدار 1.0.0 (النهائي)',
    craftsmanshipTag: 'صُنعت بحرفية وشغف لنقاء الصوت والتصميم الزجاجي الحديث.',
  },
};

export type TranslationKey = keyof typeof TRANSLATIONS.en;

using System.Text.Json;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using Microsoft.Win32;

namespace TahminArenasi;

public partial class MainWindow
{
    readonly string profilesPath = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi", "player_profiles.json");
    readonly Dictionary<string, PlayerProfile> profiles = new(StringComparer.OrdinalIgnoreCase);
    Border? activeProfileCard;
    sealed record MarketItem(string Id, string Name, string Icon, int Price, string Kind, string? Back = null, bool Retired = false, bool NewYear = false, int Level = 0, bool Special = false);
    /// <summary>Yılbaşı paketi 15 Ocak gece yarısına kadar satılır; alanlarda kalır.</summary>
    static readonly DateTime NewYearEnd = new(2027, 1, 15, 21, 0, 0, DateTimeKind.Utc);
    static bool OnSale(MarketItem x) => !x.Retired && !x.Special && x.Level == 0 && (!x.NewYear || DateTime.UtcNow < NewYearEnd);
    sealed record MarketSet(string Id, string Name, string[] Items);
    const int SetGold = 500;

    // Ürün kodları, adları ve fiyatları online sürümle (online/public/catalog.js) aynıdır.
    static readonly MarketItem[] MarketCatalog =
    {
        new("av00", "Standart Avatar", "🙂", 0, "avatar"),
        new("av17", "Uzaylı", "👽", 0, "avatar", "#0E4A3A"),
        new("av07", "Robot", "🤖", 0, "avatar", "#0B4660"),
        new("av15", "Bilge Baykuş", "🦉", 0, "avatar", "#4D2C16"),
        new("av06", "Panda", "🐼", 0, "avatar", "#38456B"),
        new("fr00", "Standart", "▫️", 0, "frame"),
        new("ef00", "Efekt Yok", "—", 0, "effect"),
        new("fr22", "Bakır", "♨", 120, "frame"),
        new("av13", "Penguen", "🐧", 140, "avatar", "#123A66"),
        new("av03", "Tilki", "🦊", 220, "avatar", "#6B2A0C"),
        new("fr07", "Gümüş Ay", "🌙", 220, "frame"),
        new("fr15", "Bahar Çiçeği", "🌸", 240, "frame"),
        new("av04", "Kurt", "🐺", 320, "avatar", "#1C2B52"),
        new("fr12", "Okyanus", "🌊", 360, "frame"),
        new("av05", "Aslan", "🦁", 380, "avatar", "#713708"),
        new("ef07", "Kıvılcım Yağmuru", "✧", 380, "effect"),
        new("fr23", "Kadim Ahşap", "✥", 390, "frame"),
        new("av12", "Korsan", "🏴‍☠️", 420, "avatar", "#4A1020"),
        new("ef04", "Örümcek Ağı", "🕸️", 420, "effect"),
        new("av16", "Ahtapot", "🐙", 450, "avatar", "#43145F"),
        new("ef08", "Buz Buharı", "❄", 450, "effect"),
        new("fr06", "Altın", "👑", 480, "frame"),
        new("ef01", "Alev", "🔥", 500, "effect"),
        new("ef02", "Buz", "❄️", 500, "effect"),
        new("fr01", "Alev Çemberi", "🔥", 520, "frame"),
        new("fr02", "Buz Kristali", "❄️", 580, "frame"),
        new("av33", "Orman Elfi", "✦", 600, "avatar", "#143D1E"),
        new("fr04", "Örümcek Ağı", "🕸️", 620, "frame"),
        new("fr13", "Gökkuşağı", "🌈", 620, "frame"),
        new("fr08", "Zümrüt", "💚", 640, "frame"),
        new("fr03", "Şimşek", "⚡", 650, "frame"),
        new("fr18", "Güneş", "☀️", 690, "frame"),
        new("fr10", "Neon Siber", "💠", 700, "frame"),
        new("ef03", "Şimşek", "⚡", 700, "effect"),
        new("ef12", "Zehirli Sis", "✦", 720, "effect"),
        new("fr16", "Mekanik", "⚙️", 740, "frame"),
        new("ef10", "Kor Patlaması", "🔥", 760, "effect"),
        new("fr11", "Lav", "🌋", 780, "frame"),
        new("av22", "Ateş Savaşçısı", "✦", 800, "avatar", "#5C1230"),
        new("ef13", "Gölge", "✦", 800, "effect"),
        new("fr29", "Platin", "✦", 820, "frame"),
        new("av09", "Siber Ninja", "🥷", 850, "avatar", "#141A3A"),
        new("ef09", "Beyaz Enerji", "✦", 850, "effect"),
        new("fr14", "Gölge", "🌑", 880, "frame"),
        new("av08", "Yıldız Muhafızı", "👨‍🚀", 900, "avatar", "#4A1268"),
        new("fr26", "Yakut", "◆", 900, "frame"),
        new("ef05", "Elmas", "💎", 900, "effect"),
        new("av18", "Karanlık Şövalye", "🛡️", 950, "avatar", "#401018"),
        new("fr05", "Elmas", "💎", 950, "frame"),
        new("ef11", "Gökkuşağı", "✦", 950, "effect"),
        new("av23", "Altın Samuray", "✦", 980, "avatar", "#6B2408"),
        new("fr17", "Kadim Rün", "🔮", 980, "frame"),
        new("av34", "Gölge Suikastçısı", "✦", 1000, "avatar", "#0C0620"),
        new("av32", "Buz Büyücüsü", "✦", 1100, "avatar", "#123F86"),
        new("av24", "Buz Hükümdarı", "✦", 1200, "avatar", "#0C3A7A"),
        new("fr09", "Kozmik Galaksi", "🌌", 1200, "frame"),
        new("ef06", "Kozmik Enerji", "🌌", 1200, "effect"),
        new("av25", "Şimşek Tanrısı", "✦", 1300, "avatar", "#3B4306"),
        new("fr30", "Kutsal Işık", "✦", 1300, "frame"),
        new("ef15", "Kutsal Işık", "✦", 1300, "effect"),
        new("av36", "Anka Muhafızı", "✦", 1350, "avatar", "#5A0F2A"),
        new("av10", "Efsanevi Büyücü", "🧙", 1400, "avatar", "#2A1670"),
        new("ef14", "Ejderha Ateşi", "✦", 1400, "effect"),
        new("av31", "Kozmik Savaşçı", "✦", 1450, "avatar", "#120A3A"),
        new("fr28", "Efsanevi Kraliyet", "♛", 1450, "frame"),
        new("av11", "Ejderha Kralı", "🐉", 1500, "avatar", "#0D4A63"),
        new("av21", "Işık Tanrısı", "✦", 1500, "avatar", "#7A3D06"),
        new("av35", "Gökkuşağı Ejderhası", "✦", 1500, "avatar", "#2A1670"),
        new("fr20", "Ejderha Kralı", "✨", 1500, "frame"),
        new("av42", "Kardan Adam", "⛄", 450, "avatar", "#164A86", NewYear: true),
        new("av43", "Ren Geyiği", "🦌", 500, "avatar", "#4A2410", NewYear: true),
        new("av41", "Noel Baba", "🎅", 600, "avatar", "#5C0D1E", NewYear: true),
        new("fr41", "Işıklı Çam", "🎄", 700, "frame", NewYear: true),
        new("ef41", "Kar Yağışı", "❄", 400, "effect", NewYear: true),
        new("ef42", "Havai Fişek", "✦", 900, "effect", NewYear: true),
        // Özel gün ürünleri Etkinlikler sayfasından, yalnızca kendi günlerinde alınır; alınanlar burada kullanılır.
        new("fr61", "Ramazan Kandili", "★", 650, "frame", Special: true),
        new("fr62", "Bayram Şekeri", "★", 550, "frame", Special: true),
        new("fr63", "Uçurtma Şenliği", "★", 500, "frame", Special: true),
        new("fr64", "Gençlik Meşalesi", "★", 600, "frame", Special: true),
        new("fr65", "Zafer Defnesi", "★", 750, "frame", Special: true),
        new("fr66", "Cumhuriyet", "★", 800, "frame", Special: true),
        new("fr67", "Yaz Güneşi", "★", 550, "frame", Special: true),
        new("ef61", "Yıldızlı Gece", "✦", 450, "effect", Special: true),
        new("ef62", "Şeker Yağmuru", "✦", 400, "effect", Special: true),
        new("ef63", "Balon Şenliği", "✦", 400, "effect", Special: true),
        new("ef64", "Meşale", "✦", 500, "effect", Special: true),
        new("ef65", "Zafer Kıvılcımı", "✦", 600, "effect", Special: true),
        new("ef66", "Cumhuriyet Coşkusu", "✦", 650, "effect", Special: true),
        new("ef67", "Deniz Serinliği", "✦", 350, "effect", Special: true),
        // Seviye ödülleri: satılmaz, ortak hesapta o seviyeye ulaşınca verilir.
        new("fr51", "Bronz Yıldız", "★", 0, "frame", Level: 10),
        new("fr52", "Gümüş Kanat", "★", 0, "frame", Level: 20),
        new("fr53", "Altın Defne", "★", 0, "frame", Level: 30),
        new("fr54", "Kristal Taht", "★", 0, "frame", Level: 40),
        new("fr55", "Arena Efsanesi", "★", 0, "frame", Level: 50),
        // Yalnızca kazanılan çerçeveler: alanlarda görünür, satılmaz.
        new("fr71", "Gece Şampiyonu", "★", 1500, "frame", Special: true),
        new("fr72", "Kış Yıldızı", "★", 1500, "frame", Special: true),
        new("tp01", "Eğlence Paketi", "🤪", 200, "react"),
        new("tp02", "Ateşli Paket", "🔥", 300, "react"),
        new("tp03", "Hazır Sözler", "💬", 350, "react"),
        new("tp04", "Efsane Paketi", "👑", 600, "react"),
        // Satıştan kalkan eski ürünler: satın alanlar kullanmaya devam eder.
        new("av01", "Kâşif", "🧭", 120, "avatar", null, true),
        new("av02", "Şampiyon", "🏆", 180, "avatar", null, true),
        new("av14", "Kaplan", "🐯", 850, "avatar", null, true),
        new("av19", "Anka", "🔥", 2100, "avatar", null, true),
        new("av20", "Kristal", "💎", 2600, "avatar", null, true),
        new("fr19", "Kutup", "🧊", 2100, "frame", null, true),
        new("fr21", "Dövme Demir", "⚒", 1100, "frame", null, true),
        new("fr24", "Granit", "⬡", 460, "frame", null, true),
        new("fr25", "Karbon Yarığı", "裂", 2250, "frame", null, true),
        new("fr27", "Buz Elması", "❖", 2350, "frame", null, true),
    };
    static readonly MarketSet[] MarketSets =
    {
        new("ejder", "Ejderha Koleksiyonu", new[] { "av11", "fr20", "ef14" }),
        new("kozmik", "Kozmik Koleksiyon", new[] { "av31", "av08", "fr09", "ef06" }),
        new("kutsal", "Kutsal Işık Koleksiyonu", new[] { "av21", "fr30", "fr18", "ef15" }),
        new("buz", "Buz Krallığı Koleksiyonu", new[] { "av24", "av32", "fr02", "ef02", "ef08" }),
        new("neon", "Neon Savaşçı Koleksiyonu", new[] { "av09", "fr10", "ef09" }),
        new("gokkusagi", "Gökkuşağı Koleksiyonu", new[] { "av35", "fr13", "ef11" }),
        new("anka", "Anka Koleksiyonu", new[] { "av36", "av22", "fr01", "ef01" }),
        new("golge", "Gölge Koleksiyonu", new[] { "av34", "av18", "fr14", "ef13" }),
        new("yilbasi", "Yılbaşı Koleksiyonu", new[] { "av41", "av42", "av43", "fr41", "ef41", "ef42" }),
    };

    void LoadProfiles()
    {
        try
        {
            if (File.Exists(profilesPath))
            {
                var loaded = JsonSerializer.Deserialize<Dictionary<string, PlayerProfile>>(File.ReadAllText(profilesPath));
                if (loaded != null) foreach (var pair in loaded)
                {
                    // JSON'dan gelen kümeler ve eksik alanlar burada tamamlanır; eski kayıtlar aynen korunur.
                    var p = pair.Value ?? new PlayerProfile();
                    p.Owned = new HashSet<string>(p.Owned ?? new(), StringComparer.OrdinalIgnoreCase) { "av00", "fr00", "ef00" };
                    p.Ops ??= new();
                    p.ClaimedSets = new HashSet<string>(p.ClaimedSets ?? new(), StringComparer.OrdinalIgnoreCase);
                    profiles[NormalizePlayerName(pair.Key)] = p;
                }
            }
        }
        catch { profiles.Clear(); }
        foreach (var name in previousPlayerNames) EnsureProfile(name);
        SaveProfiles();
    }

    PlayerProfile EnsureProfile(string name)
    {
        name = NormalizePlayerName(name);
        if (botProfiles.TryGetValue(name, out var bot)) return bot;
        if (!profiles.TryGetValue(name, out var profile))
        {
            profile = new PlayerProfile();
            profile.Owned.Add("av00"); profile.Owned.Add("fr00"); profile.Owned.Add("ef00");
            profiles[name] = profile;
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 200;
        }
        return profile;
    }

    void SaveProfiles()
    {
        try
        {
            Directory.CreateDirectory(dataDir);
            var temp = profilesPath + ".tmp";
            File.WriteAllText(temp, JsonSerializer.Serialize(profiles, new JsonSerializerOptions { WriteIndented = true }));
            File.Move(temp, profilesPath, true);
            SaveEconomy();
        }
        catch (Exception ex) { MessageBox.Show("Oyuncu profilleri kaydedilemedi: " + ex.Message); }
    }

    void RenderSetupPlayers(StackPanel host)
    {
        foreach (var name in previousPlayerNames) EnsureProfile(name);
        var panel = Card();
        panel.Margin = new Thickness(0, 0, 0, 16);
        panel.Padding = new Thickness(16);
        var stack = new StackPanel();
        panel.Child = stack;
        var heading = new Grid();
        heading.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        heading.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        heading.Children.Add(Text("OYUNCU PROFİLLERİ  ·  BAKİYE SIRALAMASI", 14, Accent, true));
        var add = ActionButton("+ OYUNCU EKLE", true);
        add.Height = 32; add.FontSize = 10;
        Grid.SetColumn(add, 1); heading.Children.Add(add);
        stack.Children.Add(heading);
        add.Click += (s, e) =>
        {
            var input = InputBox(""); input.Width = 240;
            var dlg = new Window { Title = "Yeni oyuncu", Width = 330, Height = 170, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Bg, Content = new StackPanel { Margin = new Thickness(18), Children = { Text("OYUNCU ADI", 11, Accent, true), input } } };
            var ok = ActionButton("EKLE", true); ok.Margin = new Thickness(0, 8, 0, 0); ((StackPanel)dlg.Content).Children.Add(ok); ok.Click += (_, _) => dlg.DialogResult = true;
            if (dlg.ShowDialog() != true) return;
            var name = NormalizePlayerName(input.Text);
            if (string.IsNullOrWhiteSpace(name)) return;
            if (!previousPlayerNames.Contains(name, StringComparer.OrdinalIgnoreCase)) { previousPlayerNames.Add(name); previousPlayerNames = previousPlayerNames.OrderBy(x => x).ToList(); SavePlayerNames(); }
            EnsureProfile(name); SaveProfiles(); ShowSetup();
        };
        var ordered = previousPlayerNames.OrderByDescending(n => playerBalances.TryGetValue(n, out var b) ? b : 200).ThenBy(n => n).ToList();
        if (ordered.Count == 0) stack.Children.Add(Text("Henüz kayıtlı oyuncu yok. İlk oyuncunu ekleyebilirsin.", 12, Muted, false));
        foreach (var name in ordered)
        {
            var row = new Grid { Margin = new Thickness(0, 7, 0, 0) };
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(58) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            var profile = EnsureProfile(name);
            var avatar = Portrait(profile, 54); avatar.Margin = new Thickness(-4, -6, 4, -6); Grid.SetColumn(avatar, 0); row.Children.Add(avatar);
            var nameText = Text(name + "   ·   " + (playerBalances.TryGetValue(name, out var bal) ? bal : 200).ToString("N0") + " altın", 13, TextMain, true);
            Grid.SetColumn(nameText, 1); row.Children.Add(nameText);
            var edit = ActionButton("PROFİLİ AÇ  ›", false); edit.Height = 30; edit.FontSize = 10; Grid.SetColumn(edit, 2); row.Children.Add(edit);
            edit.Click += (s, e) => ShowPlayerProfile(name);
            stack.Children.Add(row);
        }
        host.Children.Insert(1, panel);
    }

    void ShowPlayerProfile(string name)
    {
        var p = EnsureProfile(name);
        var dlg = new Window { Title = name + " · Oyuncu profili", Width = 470, Height = 640, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Bg, ResizeMode = ResizeMode.NoResize };
        var root = new StackPanel { Margin = new Thickness(22) };
        var titleRow = new StackPanel { Orientation = Orientation.Horizontal };
        titleRow.Children.Add(Portrait(p, 92)); var titleText = Text(name, 23, TextMain, true); titleText.VerticalAlignment = VerticalAlignment.Center; titleText.Margin = new Thickness(10, 0, 0, 0);
        titleRow.Children.Add(titleText); root.Children.Add(titleRow);
        root.Children.Add(Text("Sahip olduğun ürünleri seçerek kuşanabilirsin. Satın aldıkların kalıcıdır.", 12, Muted, false));
        ComboBox Picker(string kind, string selected)
        {
            var items = MarketCatalog.Where(x => x.Kind == kind && (Owns(p, x) || x.Id == selected)).ToList();
            return new ComboBox { ItemsSource = items, DisplayMemberPath = "Name", SelectedValuePath = "Id", SelectedValue = selected, Height = 36, Margin = new Thickness(0, 5, 0, 10), Foreground = TextMain, Background = FieldBg };
        }
        root.Children.Add(Label("PROFİL RESMİ")); var avatar = Picker("avatar", p.AvatarId); root.Children.Add(avatar);
        root.Children.Add(Label("ÇERÇEVE")); var frame = Picker("frame", p.FrameId); root.Children.Add(frame);
        root.Children.Add(Label("SIRA EFEKTİ")); var effect = Picker("effect", p.EffectId); root.Children.Add(effect);
        var photoButton = ActionButton("KENDİ FOTOĞRAFINI YÜKLE", false); photoButton.Height=34; photoButton.Margin=new Thickness(0,0,0,8); root.Children.Add(photoButton);
        photoButton.Click += (s,e) =>
        {
            var picker = new OpenFileDialog { Title="Profil fotoğrafı seç", Filter="Görseller|*.png;*.jpg;*.jpeg;*.webp;*.bmp" };
            if (picker.ShowDialog(dlg) != true) return;
            try
            {
                var folder=System.IO.Path.Combine(dataDir,"avatars"); Directory.CreateDirectory(folder);
                var target=System.IO.Path.Combine(folder, NormalizePlayerName(name).Replace(" ","_") + System.IO.Path.GetExtension(picker.FileName).ToLowerInvariant());
                File.Copy(picker.FileName,target,true); p.CustomAvatarPath=target; p.PhotoDirty=true; SaveProfiles();
                MessageBox.Show("Profil fotoğrafı kaydedildi. Bu fotoğraf bu cihazdaki oyuncu profilinde kullanılacak.");
            }
            catch(Exception ex){MessageBox.Show("Fotoğraf yüklenemedi: "+ex.Message);}
        };
        if (!string.IsNullOrWhiteSpace(p.CustomAvatarPath))
        {
            var removePhoto = ActionButton("FOTOĞRAFI KALDIR, AVATARIMI KULLAN", false); removePhoto.Height = 34; removePhoto.Margin = new Thickness(0, 0, 0, 8); root.Children.Add(removePhoto);
            removePhoto.Click += (s, e) => { p.CustomAvatarPath = null; p.PhotoDirty = true; SaveProfiles(); dlg.DialogResult = true; };
        }
        root.Children.Add(Text("Sahip olunan ürün sayısı: " + MarketCatalog.Count(x => Owns(p, x)), 12, Accent, true));
        var save = ActionButton("DEĞİŞİKLİKLERİ KAYDET", true); save.Margin = new Thickness(0, 12, 0, 0); root.Children.Add(save);
        save.Click += (s, e) =>
        {
            foreach (var x in new[] { avatar, frame, effect }.Select(c => FindItem(c.SelectedValue as string)).OfType<MarketItem>().Where(x => !Wears(p, x) && x.Id != p.AvatarId)) RecordWear(name, x);
            if (avatar.SelectedValue is string a && a != p.AvatarId) { p.AvatarId = a; p.CustomAvatarPath = null; }
            if (frame.SelectedValue is string f) p.FrameId = f;
            if (effect.SelectedValue is string ef) p.EffectId = ef;
            p.AvatarIcon = FindItem(p.AvatarId)?.Icon ?? "🙂";
            SaveProfiles(); dlg.DialogResult = true;
        };
        dlg.Content = root;
        if (dlg.ShowDialog() == true) { _ = Sync(name); if (view == "giris") ShowStart(); else ShowSetup(); }
    }

    void RemoveActiveProfile()
    {
        if (activeProfileCard != null) { activeProfileCard.BeginAnimation(OpacityProperty, null); (activeProfileCard.Parent as Panel)?.Children.Remove(activeProfileCard); activeProfileCard = null; }
    }

    class PlayerProfile
    {
        public string AvatarId { get; set; } = "av00";
        public string FrameId { get; set; } = "fr00";
        public string EffectId { get; set; } = "ef00";
        public string AvatarIcon { get; set; } = "🙂";
        public string? CustomAvatarPath { get; set; }
        public string? Token { get; set; }                 // ortak hesabın kimliği; yalnızca bu bilgisayarda durur
        public bool SignedOut { get; set; }                // hesap başka cihazdan kapatıldı, yeniden giriş bekleniyor
        public List<SyncOp> Ops { get; set; } = new();      // sunucuya henüz gitmemiş işlemler
        public string? SrvAv { get; set; }
        public string? SrvFr { get; set; }
        public string? SrvEf { get; set; }
        public string? SrvPhoto { get; set; }
        public string? Title { get; set; }                 // çok oyunculu odalarda kazanılan unvan
        public int Level { get; set; }                     // ortak hesabın seviyesi
        public bool PhotoDirty { get; set; }
        public HashSet<string> ClaimedSets { get; set; } = new(StringComparer.OrdinalIgnoreCase);
        public HashSet<string> Owned { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    }
}

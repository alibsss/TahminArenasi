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
    readonly record struct MarketItem(string Id, string Name, string Icon, int Price, string Kind, string Description);

    static readonly MarketItem[] MarketCatalog =
    {
        new("av00","Standart Avatar","🙂",0,"avatar","Ücretsiz başlangıç avatarı"), new("fr00","Standart Çerçeve","▫️",0,"frame","Ücretsiz başlangıç çerçevesi"), new("ef00","Efekt Yok","—",0,"effect","Standart görünüm"),
        new("av01","Kâşif","🧭",120,"avatar","Meraklı gezgin"), new("av02","Şampiyon","🏆",180,"avatar","Zafer ruhu"),
        new("av03","Tilki","🦊",260,"avatar","Kurnaz ve hızlı"), new("av04","Kurt","🐺",420,"avatar","Gece avcısı"),
        new("av05","Aslan","🦁",520,"avatar","Cesur lider"), new("av06","Panda","🐼",140,"avatar","Sakin güç"),
        new("av07","Robot","🤖",650,"avatar","Gelecekten geldi"), new("av08","Astronot","👨‍🚀",780,"avatar","Uzay kaşifi"),
        new("av09","Ninja","🥷",1800,"avatar","Sessiz hamle"), new("av10","Büyücü","🧙",1950,"avatar","Gizemli zihin"),
        new("av11","Ejder","🐉",2400,"avatar","Efsanevi güç"), new("av12","Korsan","🏴‍☠️",480,"avatar","Hazine avcısı"),
        new("av13","Penguen","🐧",160,"avatar","Buz gibi sakin"), new("av14","Kaplan","🐯",850,"avatar","Keskin odak"),
        new("av15","Baykuş","🦉",390,"avatar","Bilge oyuncu"), new("av16","Ahtapot","🐙",1100,"avatar","Çok yönlü"),
        new("av17","Uzaylı","👽",1250,"avatar","Başka dünyadan"), new("av18","Şövalye","🛡️",1450,"avatar","Onurlu savaşçı"),
        new("av19","Anka","🔥",2100,"avatar","Küllerinden doğar"), new("av20","Kristal","💎",2600,"avatar","Nadir parıltı"),
        new("fr01","Alev Çemberi","🔥",520,"frame","Kor gibi parlayan"), new("fr02","Buz Kristali","❄️",580,"frame","Soğuk mavi ışık"),
        new("fr03","Yıldırım","⚡",760,"frame","Enerji halkası"), new("fr04","Örümcek Ağı","🕸️",620,"frame","Ağ dokulu çerçeve"),
        new("fr05","Elmas","💎",1250,"frame","Keskin kristal"), new("fr06","Altın","👑",1550,"frame","Altın işlemeli"),
        new("fr07","Gümüş","🌙",220,"frame","Ay ışığı"), new("fr08","Zümrüt","💚",900,"frame","Yeşil taşlar"),
        new("fr09","Galaksi","🌌",1850,"frame","Yıldız tozu"), new("fr10","Neon","💠",820,"frame","Elektrik mavisi"),
        new("fr11","Lav","🌋",1050,"frame","Volkanik parıltı"), new("fr12","Okyanus","🌊",360,"frame","Dalga desenli"),
        new("fr13","Gökkuşağı","🌈",680,"frame","Renk geçişli"), new("fr14","Gölge","🌑",740,"frame","Karanlık aura"),
        new("fr15","Çiçek","🌸",240,"frame","Bahar motifli"), new("fr16","Mekanik","⚙️",1200,"frame","Metal dişliler"),
        new("fr17","Rün","🔮",1950,"frame","Kadim semboller"), new("fr18","Güneş","☀️",980,"frame","Işıltılı halka"),
        new("fr19","Kutup","🧊",2100,"frame","Buzlu kenarlar"), new("fr20","Efsane","✨",2800,"frame","Özel ışık efekti"),
        new("fr21","Dövme Demir","⚒",1100,"frame","Koyu dövme demir, perçinli kenar"), new("fr22","Bakır Ustalığı","♨",1180,"frame","Sıcak bakır ve oksit detayları"),
        new("fr23","Kadim Ahşap","✥",390,"frame","Oyma ahşap ve damar dokusu"), new("fr24","Granit","⬡",460,"frame","Çatlak taş ve kaya dokusu"),
        new("fr25","Karbon Yarığı","裂",2250,"frame","Karbon lifleri ve beyaz enerji çatlakları"), new("fr26","Yakut","◆",1700,"frame","Kırmızı değerli taş kakmalar"),
        new("fr27","Buz Elması","❖",2350,"frame","Keskin kristal ve soğuk parıltı"), new("fr28","Kraliyet Altını","♛",2900,"frame","Katmanlı altın işlemeler"),
        new("ef01","Alev Efekti","🔥",850,"effect","Sıranda alev parıltısı"), new("ef02","Buz Efekti","❄️",900,"effect","Buz kristali parıltısı"),
        new("ef03","Şimşek Efekti","⚡",1250,"effect","Elektrik kıvılcımları"), new("ef04","Ağ Efekti","🕸️",1050,"effect","Örümcek ağı parıltısı"),
        new("ef05","Elmas Efekti","💎",1900,"effect","Kristal parıltıları"), new("ef06","Galaksi Efekti","🌌",2800,"effect","Yıldızlı aura"), new("ef07","Kıvılcım Yağmuru","✧",1450,"effect","Sıra boyunca yükselen kıvılcımlar"), new("ef08","Buz Buharı","❄",1550,"effect","Soğuk sis ve buz zerrecikleri"), new("ef09","Beyaz Enerji","✦",2200,"effect","Çatlaklardan yayılan enerji"), new("ef10","Kor Patlaması","🔥",1750,"effect","Aralıklı alev patlamaları")
    };

    void LoadProfiles()
    {
        try
        {
            if (File.Exists(profilesPath))
            {
                var loaded = JsonSerializer.Deserialize<Dictionary<string, PlayerProfile>>(File.ReadAllText(profilesPath));
                if (loaded != null) foreach (var pair in loaded) profiles[NormalizePlayerName(pair.Key)] = pair.Value;
            }
        }
        catch { profiles.Clear(); }
        foreach (var name in previousPlayerNames) EnsureProfile(name);
        SaveProfiles();
    }

    PlayerProfile EnsureProfile(string name)
    {
        name = NormalizePlayerName(name);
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
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(42) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            var profile = EnsureProfile(name);
            var avatar = Text(profile.AvatarIcon, 23, TextMain, true); Grid.SetColumn(avatar, 0); row.Children.Add(avatar);
            var nameText = Text(name + "   ·   " + (playerBalances.TryGetValue(name, out var bal) ? bal : 200).ToString("N0") + " TL", 13, TextMain, true);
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
        var dlg = new Window { Title = name + " · Oyuncu profili", Width = 470, Height = 540, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Bg, ResizeMode = ResizeMode.NoResize };
        var root = new StackPanel { Margin = new Thickness(22) };
        root.Children.Add(Text(p.AvatarIcon + "  " + name, 23, TextMain, true));
        root.Children.Add(Text("Sahip olduğun ürünleri seçerek kuşanabilirsin. Satın aldıkların kalıcıdır.", 12, Muted, false));
        ComboBox Picker(string kind, string selected)
        {
            var items = MarketCatalog.Where(x => x.Kind == kind && (p.Owned.Contains(x.Id) || x.Id == selected)).ToList();
            return new ComboBox { ItemsSource = items, DisplayMemberPath = "Name", SelectedValuePath = "Id", SelectedValue = selected, Height = 36, Margin = new Thickness(0, 5, 0, 10), Background = Panel, Foreground = TextMain };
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
                File.Copy(picker.FileName,target,true); p.CustomAvatarPath=target; SaveProfiles();
                MessageBox.Show("Profil fotoğrafı kaydedildi. Bu fotoğraf bu cihazdaki oyuncu profilinde kullanılacak.");
            }
            catch(Exception ex){MessageBox.Show("Fotoğraf yüklenemedi: "+ex.Message);}
        };
        root.Children.Add(Text("Sahip olunan ürün sayısı: " + p.Owned.Count, 12, Accent, true));
        var save = ActionButton("DEĞİŞİKLİKLERİ KAYDET", true); save.Margin = new Thickness(0, 12, 0, 0); root.Children.Add(save);
        save.Click += (s, e) =>
        {
            if (avatar.SelectedValue is string a) p.AvatarId = a;
            if (frame.SelectedValue is string f) p.FrameId = f;
            if (effect.SelectedValue is string ef) p.EffectId = ef;
            p.AvatarIcon = MarketCatalog.FirstOrDefault(x => x.Id == p.AvatarId).Icon ?? "🙂";
            SaveProfiles(); dlg.DialogResult = true;
        };
        dlg.Content = root;
        if (dlg.ShowDialog() == true) ShowSetup();
    }

    FrameworkElement BuildCosmeticPreview(MarketItem item)
    {
        string material = item.Id switch
        {
            "fr01" or "ef01" => "fire",
            "fr02" or "fr19" or "ef02" => "ice",
            "fr03" or "ef03" => "steel",
            "fr05" => "diamond",
            "fr06" => "gold",
            "fr07" => "silver",
            "fr08" => "emerald",
            "fr09" => "galaxy",
            "fr11" => "copper",
            "fr16" => "iron",
            "fr21" => "iron",
            "fr22" => "copper",
            "fr23" => "wood",
            "fr24" => "stone",
            "fr25" => "carbon",
            "fr26" => "ruby",
            "fr27" => "diamond",
            "fr28" => "gold",
            _ => item.Kind == "effect" ? item.Id switch { "ef01" => "fire", "ef02" => "ice", "ef03" => "steel", "ef05" => "diamond", _ => "galaxy" } :
                 item.Kind == "avatar" ? item.Id switch {
                    "av03" or "av04" or "av05" or "av14" or "av19" => "fire",
                    "av06" or "av13" => "ice",
                    "av07" or "av08" or "av17" => "steel",
                    "av10" or "av15" => "galaxy",
                    "av11" or "av20" => "emerald",
                    "av18" => "gold",
                    _ => "avatar"
                 } : "avatar"
        };
        var palette = material switch
        {
            "fire" => new[] { "#FF3D16", "#FF9A32", "#65190F" },
            "ice" => new[] { "#E8FFFF", "#55D9FF", "#164A80" },
            "steel" => new[] { "#F3F7FF", "#879CB7", "#27364C" },
            "iron" => new[] { "#C2CCD8", "#667487", "#202B3A" },
            "copper" => new[] { "#FFD0A0", "#C87542", "#63331F" },
            "wood" => new[] { "#E8B878", "#89552E", "#3C2418" },
            "stone" => new[] { "#D6D8DF", "#777F8E", "#343A48" },
            "carbon" => new[] { "#F8FFFF", "#526071", "#080D16" },
            "diamond" => new[] { "#FFFFFF", "#7CEBFF", "#3263B8" },
            "gold" => new[] { "#FFF3A5", "#D99A20", "#6C4210" },
            "silver" => new[] { "#FFFFFF", "#AEBBD0", "#56657B" },
            "emerald" => new[] { "#B7FFD8", "#13B879", "#07543D" },
            "ruby" => new[] { "#FFD1E0", "#D51D59", "#650D35" },
            "galaxy" => new[] { "#F1D7FF", "#9B62FF", "#29134F" },
            _ => new[] { "#FFD66B", "#5E91FF", "#182B55" }
        };
        var shell = new Border { Height = 142, CornerRadius = new CornerRadius(14), Margin = new Thickness(0,0,0,9), ClipToBounds = true,
            Background = new LinearGradientBrush(ColorFrom("#0A1020"), ColorFrom("#1E3150"), 35) };
        var stage = new Grid(); shell.Child = stage;
        var halo = new Ellipse { Width = 112, Height = 112, Fill = new RadialGradientBrush(ColorFrom(palette[1]), ColorFrom("#07101F")), Opacity = .42,
            HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        stage.Children.Add(halo);
        if (item.Kind == "avatar")
        {
            var portrait = new Border { Width = 86, Height = 86, CornerRadius = new CornerRadius(43), BorderThickness = new Thickness(3),
                BorderBrush = new LinearGradientBrush(ColorFrom(palette[0]), ColorFrom(palette[1]), 35),
                Background = new LinearGradientBrush(ColorFrom(palette[1]), ColorFrom(palette[2]), 45),
                HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                Child = new TextBlock { Text = item.Icon, FontSize = 48, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                    Effect = new System.Windows.Media.Effects.DropShadowEffect { Color = ColorFrom(palette[0]), BlurRadius = 18, ShadowDepth = 1, Opacity = .9 } } };
            stage.Children.Add(portrait);
        }
        else
        {
            var ring = new Grid { Width = 102, Height = 102, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
            var outer = new Ellipse { StrokeThickness = 13, Stroke = new LinearGradientBrush(ColorFrom(palette[0]), ColorFrom(palette[1]), 35), Fill = Brushes.Transparent };
            ring.Children.Add(outer);
            ring.Children.Add(new Ellipse { Margin = new Thickness(5), StrokeThickness = 4, Stroke = new LinearGradientBrush(ColorFrom(palette[1]), ColorFrom(palette[2]), 90), Fill = Brushes.Transparent });
            ring.Children.Add(new Ellipse { Margin = new Thickness(13), StrokeThickness = 1.5, Stroke = new SolidColorBrush(Color.FromArgb(190,255,255,255)), Fill = Brushes.Transparent });
            if (material == "carbon")
            {
                for (int i=0;i<8;i++) { var crack = new Line { X1=51, Y1=51, X2=51+42*Math.Cos(i*Math.PI/4), Y2=51+42*Math.Sin(i*Math.PI/4), Stroke=BrushFrom(i%2==0?"#F7FFFF":"#7F9AAF"), StrokeThickness=2, Opacity=.9 }; ring.Children.Add(crack); }
            }
            if (material == "wood" || material == "iron" || material == "copper" || material == "stone")
            {
                for (int i=0;i<12;i++) { double angle=i*Math.PI/6; var rivet=new Ellipse{Width=5,Height=5,Fill=BrushFrom(palette[0]),Stroke=BrushFrom(palette[2]),StrokeThickness=1,HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(0,0,0,0),RenderTransform=new RotateTransform(i*30)}; Canvas.SetLeft(rivet, 48+43*Math.Cos(angle)); Canvas.SetTop(rivet,48+43*Math.Sin(angle)); var layer=new Canvas{Width=102,Height=102}; layer.Children.Add(rivet); ring.Children.Add(layer); }
            }
            stage.Children.Add(ring);
            var glyph = new TextBlock { Text = item.Kind == "effect" ? item.Icon : "✦", FontSize = 27, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                Effect = new System.Windows.Media.Effects.DropShadowEffect { Color = ColorFrom(palette[0]), BlurRadius = 16, ShadowDepth = 0, Opacity = 1 } };
            stage.Children.Add(glyph);
        }
        var pulse = new DoubleAnimation(.72, 1.0, TimeSpan.FromMilliseconds(material=="fire"?420:material=="ice"?900:1250)) { AutoReverse=true, RepeatBehavior=RepeatBehavior.Forever };
        halo.BeginAnimation(OpacityProperty,pulse);
        if (material=="fire" || material=="ice" || item.Kind=="effect")
        {
            var particles = new Canvas { IsHitTestVisible=false };
            for (int i=0;i<9;i++)
            {
                var dot=new Ellipse { Width=material=="fire"?5:4, Height=material=="fire"?8:4, Fill=BrushFrom(material=="fire"?"#FF9A32":material=="ice"?"#BDF7FF":"#D9C8FF"), Opacity=.9 };
                Canvas.SetLeft(dot,18+i*19); Canvas.SetTop(dot,material=="fire"?105-(i%3)*12:20+(i%4)*17); particles.Children.Add(dot);
                var rise=new DoubleAnimation(-22-i%4*7,TimeSpan.FromMilliseconds(800+i*90)){RepeatBehavior=RepeatBehavior.Forever};
                dot.BeginAnimation(Canvas.TopProperty,rise);
                dot.BeginAnimation(OpacityProperty,new DoubleAnimation(.15,1,TimeSpan.FromMilliseconds(500+i*80)){AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever});
            }
            stage.Children.Add(particles);
        }
        return shell;
    }

    void ShowMarket()
    {
        var page = new StackPanel { Margin = new Thickness(24, 18, 24, 24) };
        page.Children.Add(Header());
        page.Children.Add(TitleBlock("OYUNCU KOZMETİKLERİ", "TAHMİN MARKET", "Avatarını, çerçeveni ve sıra efektini keşfet. Satın aldıkların kalıcıdır."));

        var top = new Grid { Margin = new Thickness(0, 0, 0, 14) };
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        top.Children.Add(Text("ALIŞVERİŞ YAPAN OYUNCU", 11, Accent, true));
        var playerBox = new ComboBox { ItemsSource = previousPlayerNames.ToList(), SelectedIndex = previousPlayerNames.Count > 0 ? 0 : -1, Height = 38, Width = 210, Background = Panel, Foreground = TextMain, FontSize = 13, VerticalContentAlignment = VerticalAlignment.Center };
        Grid.SetColumn(playerBox, 1); top.Children.Add(playerBox); page.Children.Add(top);

        var balanceCard = Card();
        balanceCard.Padding = new Thickness(14, 10, 14, 10);
        balanceCard.Margin = new Thickness(0, 0, 0, 14);
        var balanceText = Text("BAKİYE: —", 15, BrushFrom(darkTheme ? "#F3D27A" : "#806000"), true);
        balanceCard.Child = balanceText; page.Children.Add(balanceCard);

        var categories = new[] { ("avatar", "AVATAR"), ("frame", "ÇERÇEVE"), ("effect", "EFEKT") };
        var tabs = new Grid { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 0, 0, 14) };
        for (int i = 0; i < 3; i++) tabs.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        var listHost = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center };
        var scroller = new ScrollViewer { Content = listHost, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, MinHeight = 260, MaxHeight = 520 };
        var selectedKind = "avatar";
        void Refresh()
        {
            listHost.Children.Clear();
            if (playerBox.SelectedItem is not string name) { balanceText.Text = "ÖNCE OYUNCU EKLE"; return; }
            var profile = EnsureProfile(name);
            balanceText.Text = "KULLANILABİLİR BAKİYE  ·  " + (playerBalances.TryGetValue(name, out var b) ? b : 200).ToString("N0") + " TL";
            foreach (var item in MarketCatalog.Where(x => x.Kind == selectedKind).OrderBy(x => x.Price))
            {
                bool owned = profile.Owned.Contains(item.Id);
                bool equipped = item.Kind == "avatar" ? item.Id == profile.AvatarId : item.Kind == "frame" ? item.Id == profile.FrameId : item.Id == profile.EffectId;
                var card = new Border
                {
                    Width = 205, Background = BrushFrom(darkTheme ? "#101A2C" : "#FFFFFF"),
                    BorderBrush = BrushFrom(equipped ? "#8B7CFF" : (darkTheme ? "#465574" : "#AAB5C8")),
                    BorderThickness = new Thickness(equipped ? 2 : 1), CornerRadius = new CornerRadius(13),
                    Padding = new Thickness(12), Margin = new Thickness(0, 0, 10, 10)
                };
                var content = new StackPanel(); card.Child = content;
                content.Children.Add(BuildCosmeticPreview(item));
                content.Children.Add(Text(item.Name, 13, TextMain, true));
                content.Children.Add(Text(item.Description, 10, Muted, false));
                string rarity = item.Price >= 2200 ? "EFSANEVİ" : item.Price >= 1450 ? "DESTANSI" : item.Price >= 850 ? "NADİR" : item.Price >= 450 ? "ALIŞILMADIK" : "YAYGIN";
                var rarityColor = item.Price >= 2200 ? "#FF7BC8" : item.Price >= 1450 ? "#B99BFF" : item.Price >= 850 ? "#62D6FF" : item.Price >= 450 ? "#75DDAA" : "#AAB6CC";
                content.Children.Add(Text("✦ " + rarity, 10, BrushFrom(rarityColor), true));
                content.Children.Add(Text(item.Price == 0 ? "ÜCRETSİZ" : item.Price.ToString("N0") + " TL", 12, BrushFrom(darkTheme ? "#F3D27A" : "#806000"), true));
                var action = ActionButton(equipped ? "KUŞANILDI" : owned ? "KUŞAN" : "SATIN AL", true);
                action.Height = 36; action.FontSize = 10; action.Margin = new Thickness(0, 7, 0, 0);
                action.IsEnabled = !equipped;
                action.Background = equipped ? BrushFrom("#16865D") : Accent;
                action.BorderBrush = action.Background;
                action.Foreground = Brushes.White;
                content.Children.Add(action);
                action.Click += (s, e) =>
                {
                    if (!owned)
                    {
                        int balance = playerBalances.TryGetValue(name, out var current) ? current : 200;
                        if (balance < item.Price) { MessageBox.Show("Bu ürün için yeterli sanal paran yok.", "Tahmin Market", MessageBoxButton.OK, MessageBoxImage.Information); return; }
                        playerBalances[name] = balance - item.Price;
                        profile.Owned.Add(item.Id);
                    }
                    if (item.Kind == "avatar") { profile.AvatarId = item.Id; profile.AvatarIcon = item.Icon; }
                    else if (item.Kind == "frame") profile.FrameId = item.Id;
                    else profile.EffectId = item.Id;
                    SaveProfiles(); Refresh();
                };
                listHost.Children.Add(card);
            }
        }
        void SelectCategory(string kind)
        {
            selectedKind = kind;
            for (int i = 0; i < 3; i++)
            {
                var button = (Button)tabs.Children[i];
                bool selected = categories[i].Item1 == selectedKind;
                button.Background = selected ? Accent : Panel;
                button.BorderBrush = selected ? Accent : BrushFrom(darkTheme ? "#53617C" : "#AAB5C8");
                button.Foreground = selected ? Brushes.White : TextMain;
                button.FontWeight = FontWeights.Bold;
            }
            Refresh();
        }
        for (int i = 0; i < categories.Length; i++)
        {
            int index = i;
            var button = ActionButton(categories[i].Item2, false);
            button.Width = 148; button.Height = 46;
            button.Margin = new Thickness(i == 0 ? 0 : 7, 0, i == 2 ? 0 : 7, 0);
            button.FontSize = 12; button.FontWeight = FontWeights.Bold;
            Grid.SetColumn(button, i); tabs.Children.Add(button);
            button.Click += (s, e) => SelectCategory(categories[index].Item1);
        }
        page.Children.Add(tabs);
        page.Children.Add(scroller);
        var back = ActionButton("← ANA MENÜ", false);
        back.HorizontalAlignment = HorizontalAlignment.Left; back.Margin = new Thickness(0, 14, 0, 0);
        back.Click += (s, e) => ShowSetup(); page.Children.Add(back);
        playerBox.SelectionChanged += (s, e) => Refresh();
        Root.Children.Clear();
        Root.Children.Add(new ScrollViewer { Content = page, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, CanContentScroll = true });
        SelectCategory("avatar");
    }

    void ShowActiveProfile(string name)
    {
        RemoveActiveProfile();
        var p = EnsureProfile(name);
        var avatarItem = MarketCatalog.FirstOrDefault(x => x.Id == p.AvatarId);
        var frameItem = MarketCatalog.FirstOrDefault(x => x.Id == p.FrameId);
        var effectItem = MarketCatalog.FirstOrDefault(x => x.Id == p.EffectId);
        var panel = new Border
        {
            Width = 220, Padding = new Thickness(12), CornerRadius = new CornerRadius(18),
            BorderThickness = new Thickness(2), BorderBrush = BrushFrom(darkTheme ? "#8B7CFF" : "#6554D9"),
            Background = new SolidColorBrush(Color.FromArgb(242, 18, 29, 49)),
            HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Bottom,
            Margin = new Thickness(0, 0, 24, 24), IsHitTestVisible = false
        };
        var stack = new StackPanel();
        var preview = new Grid { Height = 112 };
        preview.Children.Add(BuildCosmeticPreview(avatarItem));
        var frameRing = BuildCosmeticPreview(frameItem);
        frameRing.Margin = new Thickness(48, 0, 48, 0);
        preview.Children.Add(frameRing);
        stack.Children.Add(preview);
        if (!string.IsNullOrWhiteSpace(p.CustomAvatarPath) && File.Exists(p.CustomAvatarPath))
        {
            try { var photo=new System.Windows.Controls.Image { Source=new System.Windows.Media.Imaging.BitmapImage(new Uri(p.CustomAvatarPath)), Width=72, Height=72, Stretch=System.Windows.Media.Stretch.UniformToFill, HorizontalAlignment=HorizontalAlignment.Center }; stack.Children.Add(photo); } catch { }
        }
        stack.Children.Add(Text(name, 17, Brushes.White, true));
        stack.Children.Add(Text(effectItem.Icon + "  " + effectItem.Name.ToUpperInvariant(), 10, BrushFrom("#FFE19A"), true));
        var liveEffect=BuildCosmeticPreview(effectItem); liveEffect.Height=72; liveEffect.Margin=new Thickness(0,6,0,0); stack.Children.Add(liveEffect);
        panel.Child = stack;
        Root.Children.Add(panel); activeProfileCard = panel;
        var pulse = new DoubleAnimation(0.84, 1.0, TimeSpan.FromMilliseconds(900)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever };
        panel.BeginAnimation(OpacityProperty, pulse);
    }

    string FrameColor(string id) => id switch { "fr01" => "#FF713D", "fr02" => "#75DDFB", "fr03" => "#F5D64E", "fr05" => "#78E8FF", "fr06" => "#E9B94F", "fr09" => "#9D7CFF", "fr11" => "#E65C38", "fr20" => "#E9A7FF", _ => "#8B7CFF" };
    void RemoveActiveProfile()
    {
        if (activeProfileCard != null) { activeProfileCard.BeginAnimation(OpacityProperty, null); Root.Children.Remove(activeProfileCard); activeProfileCard = null; }
    }

    class PlayerProfile
    {
        public string AvatarId { get; set; } = "av00";
        public string FrameId { get; set; } = "fr00";
        public string EffectId { get; set; } = "ef00";
        public string AvatarIcon { get; set; } = "🙂";
        public string? CustomAvatarPath { get; set; }
        public HashSet<string> Owned { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    }
}

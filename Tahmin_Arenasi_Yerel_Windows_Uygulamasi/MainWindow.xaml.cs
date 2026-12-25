using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Threading;
using System.Media;

namespace TahminArenasi;

public partial class MainWindow : Window
{
    readonly string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi");
    string dataPath = "";
    List<Question> bank = new(); List<Question> gameQuestions = new(); List<string> players = new(); List<int> scores = new(); List<double?> guesses = new();
    Dictionary<string, PlayerStats> stats = new();
    HashSet<string> selectedCategories = new(StringComparer.OrdinalIgnoreCase);
    int round, turn, totalRounds, roundStarter, secondsPerTurn = 20, timeLeft;
    string gameMode = "Klasik"; bool isPaused = false; HashSet<string> favoriteQuestions = new(StringComparer.Ordinal);
    HashSet<string> usedQuestionKeys = new(StringComparer.Ordinal);
    bool darkTheme = true, soundsEnabled = true, musicEnabled = false, doubleFinal = true, countdownSoundsEnabled = true;
    int roundStarterOffset = 0;
    Dictionary<string,List<string>> playerRewards = new(StringComparer.OrdinalIgnoreCase);
    readonly string rewardsPath;
    int goldBalance = 5000;
    HashSet<string> ownedAvatars = new(StringComparer.OrdinalIgnoreCase) { "Şövalye" };
    HashSet<string> ownedFrames = new(StringComparer.OrdinalIgnoreCase) { "Bakır" };
    HashSet<string> ownedEffects = new(StringComparer.OrdinalIgnoreCase) { "Gökkuşağı" };
    string selectedAvatar = "Şövalye", selectedFrame = "Bakır", selectedEffect = "Gökkuşağı";
    readonly string cosmeticsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi", "cosmetics.json");
    readonly (string Name,int Price,string Rarity,string Emoji,string Color)[] avatarCatalog = {
        ("Şövalye",100,"Yaygın","🛡️","#38BDF8"),("Suikastçı",150,"Yaygın","🥷","#A78BFA"),("Ateş Savaşçısı",200,"Yaygın","🔥","#F97316"),("Buz Büyücüsü",300,"Alışılmadık","🧙","#67E8F9"),("Siber Ninja",400,"Alışılmadık","🤖","#D946EF"),("Orman Elfi",450,"Alışılmadık","🏹","#4ADE80"),("Samuray",600,"Nadir","⚔️","#F43F5E"),("Gölge Ninja",700,"Nadir","🌑","#8B5CF6"),("Baş Büyücü",800,"Nadir","🔮","#C084FC"),("Buz Ejderhası",950,"Destansı","🐉","#38BDF8"),("Anka",1050,"Destansı","🦅","#FB923C"),("Gölge Kralı",1150,"Destansı","👑","#64748B"),("Kozmik Savaşçı",1300,"Efsanevi","🌌","#A78BFA"),("Işık Tanrısı",1400,"Efsanevi","✨","#FDE68A"),("Ejder Kralı",1500,"Efsanevi","🐲","#F59E0B")
    };
    readonly (string Name,int Price,string Emoji,string Color)[] frameCatalog = {
        ("Bakır",100,"🟤","#B87333"),("Gümüş",200,"⚪","#CBD5E1"),("Demir",300,"⚙️","#64748B"),("Altın",500,"👑","#FACC15"),("Buz Kristali",650,"❄️","#38BDF8"),("Alev",750,"🔥","#F97316"),("Şimşek",750,"⚡","#60A5FA"),("Karbon",900,"⬛","#475569"),("Elmas",1100,"💎","#67E8F9"),("Kozmik",1300,"🌌","#A78BFA"),("Ejderha",1500,"🐉","#F59E0B")
    };
    readonly (string Name,int Price,string Emoji,string Color,string Description)[] effectCatalog = {
        ("Alev",350,"🔥","#FF642E","Kızıl alev parçacıkları"),
        ("Buz",350,"❄️","#53D8FF","Buz kristalleri ve soğuk ışık"),
        ("Şimşek",450,"⚡","#7C8CFF","Elektrik arkları"),
        ("Gökkuşağı",600,"🌈","#F472D0","Çok renkli neon ışık halkası"),
        ("Zehirli Sis",650,"☠","#65E38B","Zümrüt renkli sis"),
        ("Gölge",700,"🌑","#9B78D6","Mor karanlık aura"),
        ("Kozmik",850,"🌌","#B58CFF","Yıldız tozu ve galaksi"),
        ("Ejderha Ateşi",1000,"🐉","#FFB13B","Altın ejderha alevi")
    };
    void LoadCosmetics(){try{if(File.Exists(cosmeticsPath)){var d=JsonSerializer.Deserialize<CosmeticSave>(File.ReadAllText(cosmeticsPath));if(d!=null){goldBalance=d.Gold;ownedAvatars=d.Avatars.ToHashSet(StringComparer.OrdinalIgnoreCase);ownedFrames=d.Frames.ToHashSet(StringComparer.OrdinalIgnoreCase);ownedEffects=(d.Effects??new List<string>{"Gökkuşağı"}).ToHashSet(StringComparer.OrdinalIgnoreCase);selectedAvatar=d.SelectedAvatar;selectedFrame=d.SelectedFrame;selectedEffect=d.SelectedEffect??"Gökkuşağı";}}}catch{}}
    void SaveCosmetics(){try{Directory.CreateDirectory(dataDir);File.WriteAllText(cosmeticsPath,JsonSerializer.Serialize(new CosmeticSave{Gold=goldBalance,Avatars=ownedAvatars.ToList(),Frames=ownedFrames.ToList(),Effects=ownedEffects.ToList(),SelectedAvatar=selectedAvatar,SelectedFrame=selectedFrame,SelectedEffect=selectedEffect},new JsonSerializerOptions{WriteIndented=true}));}catch(Exception ex){MessageBox.Show("Kozmetik envanteri kaydedilemedi: "+ex.Message);}}
    Brush CosmeticBrush(string color){
        if(color=="RAINBOW") return new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#FF5C72"),0),new GradientStop(ColorFrom("#FFB84D"),.18),new GradientStop(ColorFrom("#F9F871"),.36),new GradientStop(ColorFrom("#5DE6A5"),.54),new GradientStop(ColorFrom("#55C7FF"),.72),new GradientStop(ColorFrom("#B58CFF"),.9),new GradientStop(ColorFrom("#FF75D8"),1)},35);
        return new LinearGradientBrush(ColorFrom(color),ColorFrom("#F8F7FF"),45);
    }
    Border CreateCosmeticMedallion(string glyph,string color,double size){
        var g=new Grid{Width=size,Height=size};
        g.Children.Add(new Border{CornerRadius=new CornerRadius(size/2),BorderThickness=new Thickness(3),BorderBrush=CosmeticBrush(color),Background=new RadialGradientBrush(ColorFrom("#27345F"),ColorFrom("#080E22"))});
        g.Children.Add(new Border{Margin=new Thickness(7),CornerRadius=new CornerRadius(size/2),BorderThickness=new Thickness(2),BorderBrush=CosmeticBrush(color),Background=new SolidColorBrush(Color.FromArgb(35,255,255,255))});
        g.Children.Add(new Border{Margin=new Thickness(15),CornerRadius=new CornerRadius(size/2),BorderThickness=new Thickness(1),BorderBrush=BrushFrom("#8CA7D8"),Background=new RadialGradientBrush(ColorFrom("#31456E"),ColorFrom("#10172E"))});
        var icon=Text(glyph,size*.43,BrushFrom("#FFFFFF"),true);icon.HorizontalAlignment=HorizontalAlignment.Center;icon.VerticalAlignment=VerticalAlignment.Center;icon.Effect=new System.Windows.Media.Effects.DropShadowEffect{Color=ColorFrom(color=="RAINBOW"?"#FF8BEA":color),BlurRadius=20,ShadowDepth=0,Opacity=.9};g.Children.Add(icon);
        foreach(var p in new[]{(HorizontalAlignment.Left,VerticalAlignment.Top),(HorizontalAlignment.Right,VerticalAlignment.Top),(HorizontalAlignment.Left,VerticalAlignment.Bottom),(HorizontalAlignment.Right,VerticalAlignment.Bottom)}){
            var star=Text("✦",size*.12,BrushFrom("#FFE7A3"),true);star.HorizontalAlignment=p.Item1;star.VerticalAlignment=p.Item2;star.Margin=new Thickness(8);g.Children.Add(star);
        }
        return new Border{Width=size,Height=size,CornerRadius=new CornerRadius(size/2),Child=g,Effect=new System.Windows.Media.Effects.DropShadowEffect{Color=ColorFrom(color=="RAINBOW"?"#C77BFF":color),BlurRadius=18,ShadowDepth=0,Opacity=.65}};
    }
    readonly string[] wheelRewards = { "+2 PUAN", "RAKİP -2 PUAN", "X2 PUAN", "+5 PUAN", "RAKİP -3 PUAN", "PUAN TRANSFERİ", "İPUCU", "GÜÇLÜ İPUCU", "SORU DEĞİŞTİRME", "+10 SANİYE", "-5 PUAN" };
    HashSet<int> doubleNextRound = new();
    int[] rankPoints = new[]{5,4,3,2,1,0,0,0,0,0};
    TextBox[] pointBoxes = Array.Empty<TextBox>();
    DispatcherTimer? turnTimer;
    StackPanel page = new();
    TextBlock? questionText, categoryText, roundText, turnName, scorePanel, notice, timerText;
    StackPanel? rewardPanel;
    TextBox? guessBox; Button? submitButton, nextTurnButton; Border? revealPanel;
    TextBox[] nameBoxes = Array.Empty<TextBox>(); ComboBox? playerCountBox, questionCountBox;
    readonly List<Button> categoryButtons = new();
    Brush Bg => BrushFrom(darkTheme ? "#0B1424" : "#EDF3F8");
    Brush Panel => BrushFrom(darkTheme ? "#14243A" : "#FFFFFF");
    Brush Accent => BrushFrom(darkTheme ? "#42D9C8" : "#087F8C");
    Brush TextMain => BrushFrom(darkTheme ? "#F4F8FC" : "#152235");
    Brush Muted => BrushFrom(darkTheme ? "#AAB9CB" : "#536579");

    public MainWindow()
    {
        InitializeComponent(); Title = "TAHMİN ARENASI 1.3 YENİ KURULUM · ÇARK VE SIRA"; dataPath = Path.Combine(dataDir, "scores.json"); rewardsPath = Path.Combine(dataDir, "player_rewards.json"); Directory.CreateDirectory(dataDir);
        LoadPreferences(); LoadUsedQuestions(); LoadBank(); LoadStats(); LoadFavorites(); LoadPlayerRewards(); LoadCosmetics(); ApplyTheme(); ShowSetup();
    }
    static Brush BrushFrom(string c) => new SolidColorBrush((Color)ColorConverter.ConvertFromString(c));
    void LoadPreferences(){try{var p=JsonSerializer.Deserialize<Preferences>(File.ReadAllText(Path.Combine(dataDir,"settings.json")));if(p!=null){secondsPerTurn=p.Seconds;darkTheme=p.Dark;soundsEnabled=p.Sounds;musicEnabled=p.Music;doubleFinal=p.DoubleFinal;countdownSoundsEnabled=p.CountdownSounds; if(p.RankPoints!=null && p.RankPoints.Length>0){rankPoints=Enumerable.Range(0,10).Select(i=>i<p.RankPoints.Length?p.RankPoints[i]:0).ToArray();}}}catch{}}
    void SavePreferences(){Directory.CreateDirectory(dataDir);File.WriteAllText(Path.Combine(dataDir,"settings.json"),JsonSerializer.Serialize(new Preferences{Seconds=secondsPerTurn,Dark=darkTheme,Sounds=soundsEnabled,Music=musicEnabled,DoubleFinal=doubleFinal,CountdownSounds=countdownSoundsEnabled,RankPoints=rankPoints},new JsonSerializerOptions{WriteIndented=true}));}
    void ApplyTheme(){Background=Bg; if(Root!=null){Root.Background=darkTheme?new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#10152F"),0),new GradientStop(ColorFrom("#28164D"),0.48),new GradientStop(ColorFrom("#073D53"),1)},35):new LinearGradientBrush(ColorFrom("#F2EFFF"),ColorFrom("#DDF7F7"),35);}}
    void LoadBank(){try{var user=Path.Combine(dataDir,"questions.json");var bundled=Path.Combine(AppContext.BaseDirectory,"questions.json");var userBank=File.Exists(user)?JsonSerializer.Deserialize<List<Question>>(File.ReadAllText(user))??new():new List<Question>();var bundledBank=File.Exists(bundled)?JsonSerializer.Deserialize<List<Question>>(File.ReadAllText(bundled))??new():new List<Question>();var merged=userBank.Concat(bundledBank).Where(x=>!string.IsNullOrWhiteSpace(x.q)&&!string.IsNullOrWhiteSpace(x.c)).GroupBy(x=>QuestionKey(x),StringComparer.Ordinal).Select(g=>g.First()).ToList();bank=merged;if(!Directory.Exists(dataDir))Directory.CreateDirectory(dataDir);File.WriteAllText(user,JsonSerializer.Serialize(bank,new JsonSerializerOptions{WriteIndented=true}));}catch(Exception ex){MessageBox.Show("Soru havuzu okunamadı: "+ex.Message);bank=new();}}
    static string QuestionKey(Question q) => string.Concat((q.q ?? "").ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR")).Where(char.IsLetterOrDigit));
    void LoadUsedQuestions(){try{var f=Path.Combine(dataDir,"used_questions.json");if(File.Exists(f))usedQuestionKeys=JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(f))??new(StringComparer.Ordinal);}catch{usedQuestionKeys=new(StringComparer.Ordinal);}}
    void SaveUsedQuestions(){try{Directory.CreateDirectory(dataDir);var f=Path.Combine(dataDir,"used_questions.json");var temp=f+".tmp";File.WriteAllText(temp,JsonSerializer.Serialize(usedQuestionKeys.OrderBy(x=>x).ToList(),new JsonSerializerOptions{WriteIndented=true}));File.Move(temp,f,true);}catch(Exception ex){MessageBox.Show("Soru geçmişi kaydedilemedi: "+ex.Message);}}
    void ResetUsedQuestions(){if(MessageBox.Show("Daha önce sorulmuş sorular yeniden kullanılabilir hâle gelecek. Emin misin?","Soru geçmişini sıfırla",MessageBoxButton.YesNo,MessageBoxImage.Warning)!=MessageBoxResult.Yes)return;usedQuestionKeys.Clear();SaveUsedQuestions();ShowSettings();}
    void LoadPlayerRewards(){try{if(File.Exists(rewardsPath))playerRewards=JsonSerializer.Deserialize<Dictionary<string,List<string>>>(File.ReadAllText(rewardsPath))??new(StringComparer.OrdinalIgnoreCase);}catch{playerRewards=new(StringComparer.OrdinalIgnoreCase);}}
    void SavePlayerRewards(){try{Directory.CreateDirectory(dataDir);File.WriteAllText(rewardsPath,JsonSerializer.Serialize(playerRewards,new JsonSerializerOptions{WriteIndented=true}));}catch(Exception ex){MessageBox.Show("Oyuncu ödülleri kaydedilemedi: "+ex.Message);}}
    void LoadFavorites(){try{var f=Path.Combine(dataDir,"favorites.json");if(File.Exists(f))favoriteQuestions=JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(f))??new();}catch{favoriteQuestions=new();}}
    void SaveFavorites(){File.WriteAllText(Path.Combine(dataDir,"favorites.json"),JsonSerializer.Serialize(favoriteQuestions,new JsonSerializerOptions{WriteIndented=true}));}
    void ExportBackup(){try{var dlg=new Microsoft.Win32.SaveFileDialog{Filter="Tahmin Arenası yedeği|*.zip",FileName="TahminArenasi_Yedek.zip"};if(dlg.ShowDialog()!=true)return;using var zip=System.IO.Compression.ZipFile.Open(dlg.FileName,System.IO.Compression.ZipArchiveMode.Create);foreach(var f in Directory.GetFiles(dataDir)){var name=Path.GetFileName(f);if(name.EndsWith(".zip"))continue;System.IO.Compression.ZipFileExtensions.CreateEntryFromFile(zip,f,name);}MessageBox.Show("Yedek dosyası oluşturuldu.");}catch(Exception ex){MessageBox.Show("Yedek oluşturulamadı: "+ex.Message);}}
    void LoadStats(){try{var f=Path.Combine(dataDir,"player_stats.json");if(File.Exists(f))stats=JsonSerializer.Deserialize<Dictionary<string,PlayerStats>>(File.ReadAllText(f))??new();}catch{stats=new();}}
    void SaveStats(){File.WriteAllText(Path.Combine(dataDir,"player_stats.json"),JsonSerializer.Serialize(stats,new JsonSerializerOptions{WriteIndented=true}));}
    void Sound(string file){if(!soundsEnabled)return;try{var p=Path.Combine(AppContext.BaseDirectory,file);if(File.Exists(p))new SoundPlayer(p).Play();else SystemSounds.Asterisk.Play();}catch{SystemSounds.Asterisk.Play();}}

    void ShowSetup(){
        StopTimer(); Root.Children.Clear(); page=NewPage(); page.Margin=new Thickness(28,18,28,22); Root.Children.Add(page);
        // Üst gezinme çubuğu
        var nav=new Grid{Margin=new Thickness(0,0,0,18)};
        nav.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});
        nav.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
        var brand=new StackPanel{Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
        var logo=new Border{Width=48,Height=48,CornerRadius=new CornerRadius(15),Background=new LinearGradientBrush(ColorFrom("#12D6C5"),ColorFrom("#2878F0"),45),Child=new TextBlock{Text="TA",FontSize=19,FontWeight=FontWeights.Black,Foreground=BrushFrom("#071525"),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center}};
        brand.Children.Add(logo);var brandText=new StackPanel{Margin=new Thickness(12,0,0,0),VerticalAlignment=VerticalAlignment.Center};brandText.Children.Add(Text("SAYI TAHMİN YARIŞMASI",10,Accent,true));brandText.Children.Add(Text("TAHMİN ARENASI",21,TextMain,true));brand.Children.Add(brandText);nav.Children.Add(brand);
        var navButtons=new StackPanel{Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
        var settings=ActionButton("⚙  AYARLAR",false);settings.Width=126;settings.Height=40;settings.Click+=(s,e)=>ShowSettings();navButtons.Children.Add(settings);
        var statsBtn=ActionButton("🏆  LİDERLİK",false);statsBtn.Width=145;statsBtn.Height=40;statsBtn.Margin=new Thickness(9,0,0,0);statsBtn.Click+=(s,e)=>ShowLeaderboard();navButtons.Children.Add(statsBtn);var marketBtn=ActionButton("✨  MARKET",true);marketBtn.Width=130;marketBtn.Height=40;marketBtn.Margin=new Thickness(9,0,0,0);marketBtn.Click+=(s,e)=>ShowMarket();navButtons.Children.Add(marketBtn);
        Grid.SetColumn(navButtons,1);nav.Children.Add(navButtons);page.Children.Add(nav);

        // Büyük karşılama / oyun başlatma alanı
        var hero=new Border{CornerRadius=new CornerRadius(24),Padding=new Thickness(28,22,28,22),Margin=new Thickness(0,0,0,16),BorderThickness=new Thickness(2),BorderBrush=BrushFrom("#F9B84A"),Background=new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#6527B8"),0),new GradientStop(ColorFrom("#3158C9"),0.52),new GradientStop(ColorFrom("#087E91"),1)},45)};
        var heroGrid=new Grid();heroGrid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.6,GridUnitType.Star)});heroGrid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});hero.Child=heroGrid;
        var heroLeft=new StackPanel{VerticalAlignment=VerticalAlignment.Center};Grid.SetColumn(heroLeft,0);heroGrid.Children.Add(heroLeft);
        var pill=new Border{Background=BrushFrom("#173F50"),CornerRadius=new CornerRadius(20),Padding=new Thickness(11,5,11,5),HorizontalAlignment=HorizontalAlignment.Left,Child=Text("●  YENİ SEZON BAŞLIYOR",10,BrushFrom("#58E5D5"),true)};heroLeft.Children.Add(pill);
        var big=Text("ZEKÂNİ KONUŞTUR.\nARENANIN ŞAMPİYONU OL.",31,BrushFrom("#F5F8FF"),true);big.Margin=new Thickness(0,12,0,5);heroLeft.Children.Add(big);
        heroLeft.Children.Add(Text("Arkadaşlarınla yarış, tahminlerini kilitle ve kupayı kazan.",14,BrushFrom("#B7C7DC"),false));
        var heroRight=new Grid{Margin=new Thickness(20,0,0,0),VerticalAlignment=VerticalAlignment.Center};Grid.SetColumn(heroRight,1);heroGrid.Children.Add(heroRight);
        var orb=new Border{Width=154,Height=154,CornerRadius=new CornerRadius(77),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center,BorderThickness=new Thickness(2),BorderBrush=BrushFrom("#42D9D0"),Background=new RadialGradientBrush(ColorFrom("#285E80"),ColorFrom("#172A49")),Child=new TextBlock{Text="◎",FontSize=92,Foreground=BrushFrom("#6CE9DD"),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center}};heroRight.Children.Add(orb);
        page.Children.Add(hero);

        // Bilgi kartları
        var metrics=new UniformGrid{Columns=3,Rows=1,Margin=new Thickness(0,0,0,16)};
        int freshQuestionCount=bank.Count(q=>!usedQuestionKeys.Contains(QuestionKey(q)));
        metrics.Children.Add(MetricCard("SORU HAVUZU",$"{bank.Count:N0}",$"{freshQuestionCount:N0} daha önce sorulmamış soru", "✦"));
        metrics.Children.Add(MetricCard("OYUNCU", "2–10", "aynı ekranda yarış", "♟"));
        metrics.Children.Add(MetricCard("CEVAP SÜRESİ",secondsPerTurn==0?"SÜRESİZ":$"{secondsPerTurn} sn","ayarlar bölümünden değiştir", "◷"));
        page.Children.Add(metrics);

        // Oyun kurulum kartı
        var card=Card();card.Padding=new Thickness(22);card.Background=Panel;page.Children.Add(card);
        var grid=new Grid();grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(.88,GridUnitType.Star)});grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.12,GridUnitType.Star)});card.Child=grid;
        var left=new StackPanel{Margin=new Thickness(0,0,24,0)};Grid.SetColumn(left,0);grid.Children.Add(left);
        left.Children.Add(Text("01  ·  OYUNCULAR",12,Accent,true));left.Children.Add(Label("OYUNCU SAYISI"));
        playerCountBox=new ComboBox{ItemsSource=Enumerable.Range(2,9).Select(x=>x.ToString()).ToArray(),SelectedItem="2",Height=40,FontSize=15,Margin=new Thickness(0,6,0,12),Background=BrushFrom("#17263A"),Foreground=TextMain};left.Children.Add(playerCountBox);
        var namesGrid=new UniformGrid{Columns=2};left.Children.Add(namesGrid);
        void RebuildNames(){namesGrid.Children.Clear();int n=int.Parse(playerCountBox.SelectedItem?.ToString()??"2");nameBoxes=new TextBox[n];for(int i=0;i<n;i++){var w=new StackPanel{Margin=new Thickness(0,0,8,8)};w.Children.Add(Text($"OYUNCU {i+1}",10,Muted,true));var t=InputBox(i==0?"Ali":i==1?"Oktay":$"Oyuncu {i+1}");nameBoxes[i]=t;w.Children.Add(t);namesGrid.Children.Add(w);}}
        playerCountBox.SelectionChanged+=(s,e)=>RebuildNames();RebuildNames();
        left.Children.Add(Label("SORU SAYISI"));questionCountBox=new ComboBox{ItemsSource=new[]{"10","20","30","50","100"},SelectedItem="10",Height=40,FontSize=15,Margin=new Thickness(0,6,0,10),Background=BrushFrom("#17263A"),Foreground=TextMain};left.Children.Add(questionCountBox);
        left.Children.Add(Label("OYUN MODU"));var modeBox=new ComboBox{ItemsSource=new[]{"Klasik","Risk (2x puan)","Maraton"},SelectedItem=gameMode,Height=40,FontSize=15,Margin=new Thickness(0,6,0,0),Background=BrushFrom("#17263A"),Foreground=TextMain};modeBox.SelectionChanged+=(a,e)=>gameMode=modeBox.SelectedItem?.ToString()??"Klasik";left.Children.Add(modeBox);

        var right=new StackPanel();Grid.SetColumn(right,1);grid.Children.Add(right);
        right.Children.Add(Text("02  ·  KATEGORİLER",12,Accent,true));right.Children.Add(Text("Hangi konularda yarışmak istiyorsunuz?",17,TextMain,true));
        right.Children.Add(Text("Birden fazla kategori seçebilirsin. Seçim yapmazsan tüm konular kullanılır.",12,Muted,false));
        var cats=new WrapPanel{Margin=new Thickness(0,10,0,5)};categoryButtons.Clear();var allCats=bank.Select(x=>x.c).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x=>x).ToList();foreach(var c in allCats){var b=ActionButton(c,true);b.Tag=c;b.Height=34;b.FontSize=11;b.Padding=new Thickness(11,3,11,3);b.Margin=new Thickness(0,0,7,7);b.Click+=(s,e)=>{var key=(string)((Button)s!).Tag;if(!selectedCategories.Add(key))selectedCategories.Remove(key);RefreshCategoryButtons();};categoryButtons.Add(b);cats.Children.Add(b);}if(selectedCategories.Count==0)foreach(var c in allCats)selectedCategories.Add(c);
        var catScroll=new ScrollViewer{Content=cats,Height=122,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled};right.Children.Add(catScroll);RefreshCategoryButtons();
        var catFooter=new TextBlock{Text=$"{selectedCategories.Count} kategori seçili  ·  {bank.Count:N0} soru hazır",Foreground=Muted,FontSize=11,Margin=new Thickness(0,2,0,0)};right.Children.Add(catFooter);
        var start=ActionButton("▶   YARIŞMAYI BAŞLAT",true);start.Height=54;start.FontSize=16;start.Margin=new Thickness(0,14,0,0);start.Background=new LinearGradientBrush(ColorFrom("#18CBB8"),ColorFrom("#2878F0"),0);start.Foreground=BrushFrom("#071525");start.Click+=(s,e)=>StartGame();right.Children.Add(start);
    }

    Color ColorFrom(string c)=>(Color)ColorConverter.ConvertFromString(c);
    Border MetricCard(string title,string value,string sub,string icon){
        var palette=title switch{"SORU HAVUZU"=>(Start:"#7C3AED",End:"#4F46E5"),"OYUNCU"=>(Start:"#0891B2",End:"#0F766E"),_=>(Start:"#C2410C",End:"#BE185D")};
        var b=new Border{Background=new LinearGradientBrush(ColorFrom(palette.Start),ColorFrom(palette.End),35),BorderBrush=BrushFrom("#F7C873"),BorderThickness=new Thickness(1.3),CornerRadius=new CornerRadius(17),Padding=new Thickness(17,13,17,13),Margin=new Thickness(0,0,10,0)};
        var g=new Grid();g.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});g.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
        var st=new StackPanel();st.Children.Add(Text(title,10,BrushFrom("#FCE7F3"),true));st.Children.Add(Text(value,24,BrushFrom("#FFFFFF"),true));st.Children.Add(Text(sub,10,BrushFrom("#F3E8FF"),false));g.Children.Add(st);
        var i=Text(icon,30,BrushFrom("#FFE08A"),true);i.VerticalAlignment=VerticalAlignment.Center;Grid.SetColumn(i,1);g.Children.Add(i);b.Child=g;return b;
    }
    void RefreshCategoryButtons(){string[] colors={"#F472B6","#A78BFA","#38BDF8","#2DD4BF","#FBBF24","#FB923C","#818CF8","#4ADE80"};foreach(var b in categoryButtons){bool on=selectedCategories.Contains((string)b.Tag);if(on){int idx=Math.Abs(((string)b.Tag).GetHashCode())%colors.Length;b.Background=BrushFrom(colors[idx]);b.Foreground=BrushFrom("#17152B");b.BorderBrush=BrushFrom("#FFF1B8");b.BorderThickness=new Thickness(1.5);}else{b.Background=Panel;b.Foreground=TextMain;b.BorderBrush=BrushFrom("#5B6682");b.BorderThickness=new Thickness(1);}}}

    void ShowMarket(){
        StopTimer();Root.Children.Clear();page=NewPage();page.Margin=new Thickness(24,18,24,24);Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});
        page.Children.Add(Header());
        page.Children.Add(TitleBlock("FANTASTİK KOZMETİK KOLEKSİYONU","✦ TAHMİN MARKET","Neon ışıklar, element auraları ve ejderha işlemeli koleksiyon. Satın aldıkların kalıcı olarak saklanır."));
        var wallet=new Border{CornerRadius=new CornerRadius(18),Padding=new Thickness(18),Margin=new Thickness(0,0,0,16),Background=new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#21134D"),0),new GradientStop(ColorFrom("#173C73"),.55),new GradientStop(ColorFrom("#07566A"),1)},25),BorderBrush=CosmeticBrush("RAINBOW"),BorderThickness=new Thickness(2)};
        wallet.Child=Text($"✧  CÜZDAN: {goldBalance:N0} ALTIN     ·     AVATAR: {selectedAvatar}     ·     ÇERÇEVE: {selectedFrame}     ·     EFEKT: {selectedEffect}",16,BrushFrom("#FFFFFF"),true);page.Children.Add(wallet);
        var featured=new Border{CornerRadius=new CornerRadius(20),Padding=new Thickness(18),Margin=new Thickness(0,0,0,18),BorderThickness=new Thickness(2),BorderBrush=CosmeticBrush("RAINBOW"),Background=new LinearGradientBrush(ColorFrom("#171333"),ColorFrom("#102B4C"),35)};
        var fg=new Grid();fg.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});fg.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});featured.Child=fg;
        var featureArt=CreateCosmeticMedallion(avatarCatalog.FirstOrDefault(x=>x.Name==selectedAvatar).Emoji??"🐉",frameCatalog.FirstOrDefault(x=>x.Name==selectedFrame).Color??"#FBBF24",116);featureArt.Margin=new Thickness(0,0,18,0);fg.Children.Add(featureArt);
        var ftext=new StackPanel{VerticalAlignment=VerticalAlignment.Center};Grid.SetColumn(ftext,1);fg.Children.Add(ftext);ftext.Children.Add(Text("SEÇİLİ KOZMETİK SETİ",11,BrushFrom("#7DEBFF"),true));ftext.Children.Add(Text(selectedAvatar+"  ·  "+selectedFrame,22,BrushFrom("#FFFFFF"),true));ftext.Children.Add(Text(selectedEffect+" efekti aktif önizleme",13,BrushFrom("#D8C8FF"),true));ftext.Children.Add(Text("Mavi-mor neon, metalik altın ve ejderha parıltısı",11,BrushFrom("#AFC6E8"),false));page.Children.Add(featured);
        page.Children.Add(Text("15 EFSANEVİ AVATAR",19,BrushFrom("#FFD36A"),true));
        var avatars=new UniformGrid{Columns=5,Margin=new Thickness(0,8,0,18)};
        foreach(var a in avatarCatalog){
            bool owned=ownedAvatars.Contains(a.Name),chosen=selectedAvatar==a.Name;
            var card=new Border{CornerRadius=new CornerRadius(17),Padding=new Thickness(10),Margin=new Thickness(5),Background=new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#11172F"),0),new GradientStop(ColorFrom(a.Color),.55),new GradientStop(ColorFrom("#17102E"),1)},45),BorderBrush=chosen?CosmeticBrush("RAINBOW"):BrushFrom(a.Color),BorderThickness=new Thickness(chosen?3:1.5)};
            var stack=new StackPanel();var art=CreateCosmeticMedallion(a.Emoji,a.Color,92);art.HorizontalAlignment=HorizontalAlignment.Center;stack.Children.Add(art);stack.Children.Add(Text(a.Name,14,BrushFrom("#FFFFFF"),true));stack.Children.Add(Text(a.Rarity.ToUpperInvariant(),10,BrushFrom("#FFE7A3"),true));stack.Children.Add(Text($"✦ {a.Price:N0} ALTIN",12,BrushFrom("#FFFFFF"),true));
            var action=ActionButton(chosen?"✓ SEÇİLİ":owned?"KULLAN":"SATIN AL",true);action.Margin=new Thickness(0,8,0,0);action.Click+=(sender,e)=>{if(owned){selectedAvatar=a.Name;SaveCosmetics();ShowMarket();}else if(goldBalance>=a.Price){goldBalance-=a.Price;ownedAvatars.Add(a.Name);selectedAvatar=a.Name;SaveCosmetics();ShowMarket();}else MessageBox.Show("Bu avatar için yeterli altının yok.");};stack.Children.Add(action);card.Child=stack;avatars.Children.Add(card);
        }
        page.Children.Add(avatars);
        page.Children.Add(Text("11 EFSANEVİ ÇERÇEVE",19,BrushFrom("#FFD36A"),true));
        var frames=new UniformGrid{Columns=4,Margin=new Thickness(0,8,0,18)};
        foreach(var f in frameCatalog){
            bool owned=ownedFrames.Contains(f.Name),chosen=selectedFrame==f.Name;
            var card=new Border{CornerRadius=new CornerRadius(16),Padding=new Thickness(12),Margin=new Thickness(5),Background=new LinearGradientBrush(ColorFrom("#11172F"),ColorFrom("#20274B"),45),BorderBrush=chosen?CosmeticBrush("RAINBOW"):BrushFrom(f.Color),BorderThickness=new Thickness(chosen?3:1.5)};
            var stack=new StackPanel();var ring=CreateCosmeticMedallion(f.Emoji,f.Color,82);ring.HorizontalAlignment=HorizontalAlignment.Center;stack.Children.Add(ring);stack.Children.Add(Text(f.Name,13,BrushFrom("#FFFFFF"),true));stack.Children.Add(Text($"{f.Price:N0} ALTIN",11,BrushFrom("#C9D8F4"),true));
            var action=ActionButton(chosen?"✓ SEÇİLİ":owned?"KULLAN":"SATIN AL",true);action.Margin=new Thickness(0,7,0,0);action.Click+=(sender,e)=>{if(owned){selectedFrame=f.Name;SaveCosmetics();ShowMarket();}else if(goldBalance>=f.Price){goldBalance-=f.Price;ownedFrames.Add(f.Name);selectedFrame=f.Name;SaveCosmetics();ShowMarket();}else MessageBox.Show("Bu çerçeve için yeterli altının yok.");};stack.Children.Add(action);card.Child=stack;frames.Children.Add(card);
        }
        page.Children.Add(frames);
        page.Children.Add(Text("8 ELEMENTSEL EFEKT",19,BrushFrom("#FFD36A"),true));
        var effects=new UniformGrid{Columns=4,Margin=new Thickness(0,8,0,18)};
        foreach(var fx in effectCatalog){
            bool owned=ownedEffects.Contains(fx.Name),chosen=selectedEffect==fx.Name;
            var card=new Border{CornerRadius=new CornerRadius(16),Padding=new Thickness(12),Margin=new Thickness(5),Background=new LinearGradientBrush(ColorFrom("#11172F"),ColorFrom("#252047"),45),BorderBrush=chosen?CosmeticBrush("RAINBOW"):BrushFrom(fx.Color),BorderThickness=new Thickness(chosen?3:1.5)};
            var stack=new StackPanel();var art=CreateCosmeticMedallion(fx.Emoji,fx.Name=="Gökkuşağı"?"RAINBOW":fx.Color,76);art.HorizontalAlignment=HorizontalAlignment.Center;stack.Children.Add(art);stack.Children.Add(Text(fx.Name,14,BrushFrom("#FFFFFF"),true));stack.Children.Add(Text(fx.Description,10,BrushFrom("#B9C9E5"),false));stack.Children.Add(Text($"{fx.Price:N0} ALTIN",11,BrushFrom("#FFE7A3"),true));
            var action=ActionButton(chosen?"✓ SEÇİLİ":owned?"KULLAN":"SATIN AL",true);action.Margin=new Thickness(0,7,0,0);action.Click+=(sender,e)=>{if(owned){selectedEffect=fx.Name;SaveCosmetics();ShowMarket();}else if(goldBalance>=fx.Price){goldBalance-=fx.Price;ownedEffects.Add(fx.Name);selectedEffect=fx.Name;SaveCosmetics();ShowMarket();}else MessageBox.Show("Bu efekt için yeterli altının yok.");};stack.Children.Add(action);card.Child=stack;effects.Children.Add(card);
        }
        page.Children.Add(effects);
        var note=Text("Not: Kozmetik görselleri bu sürümde WPF vektör/ışık katmanlarıyla çizilir; ayrı 4K portre dosyaları henüz pakete eklenmedi.",11,BrushFrom("#91A7C8"),false);note.Margin=new Thickness(0,2,0,12);page.Children.Add(note);
        var back=ActionButton("← OYUNA DÖN",true);back.Click+=(sender,e)=>ShowSetup();page.Children.Add(back);
    }
    void ShowSettings(){Root.Children.Clear();page=NewPage();Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});page.Children.Add(Header());page.Children.Add(TitleBlock("KİŞİSELLEŞTİR","Ayarlar","Yarışmanın temposunu ve görünümünü belirle."));var card=Card();page.Children.Add(card);var s=new StackPanel();card.Child=s;
        s.Children.Add(Label("HER OYUNCU İÇİN CEVAP SÜRESİ"));var times=new WrapPanel();foreach(int sec in new[]{10,15,20,25,0}){var b=ActionButton(sec==0?"SÜRESİZ":$"{sec} SANİYE",secondsPerTurn==sec);b.Width=125;b.Margin=new Thickness(0,8,8,12);b.Click+=(a,e)=>{secondsPerTurn=sec;SavePreferences();ShowSettings();};times.Children.Add(b);}s.Children.Add(times);
        s.Children.Add(Label("GÖRÜNÜM TEMASI"));var themeRow=new WrapPanel();var night=ActionButton("🌙 GECE MODU",darkTheme);night.Width=170;night.Margin=new Thickness(0,8,8,12);night.Click+=(a,e)=>{darkTheme=true;SavePreferences();ApplyTheme();ShowSettings();};var day=ActionButton("☀ GÜNDÜZ MODU",!darkTheme);day.Width=190;day.Margin=new Thickness(0,8,8,12);day.Click+=(a,e)=>{darkTheme=false;SavePreferences();ApplyTheme();ShowSettings();};themeRow.Children.Add(night);themeRow.Children.Add(day);s.Children.Add(themeRow);
        s.Children.Add(Label("SES VE YARIŞMA SEÇENEKLERİ"));var toggles=new WrapPanel();AddToggle(toggles,"Ses efektleri",soundsEnabled,v=>soundsEnabled=v);AddToggle(toggles,"Son 5 saniye uyarı sesi",countdownSoundsEnabled,v=>countdownSoundsEnabled=v);AddToggle(toggles,"Arka plan müziği (hazır değil)",musicEnabled,v=>musicEnabled=v,false);AddToggle(toggles,"Final sorusu çift puan",doubleFinal,v=>doubleFinal=v);s.Children.Add(toggles);
        s.Children.Add(Label("SIRALAMA PUANLARI · DEĞİŞTİRİLEBİLİR"));
        s.Children.Add(Text("İlk 10 sıra için puanları ayrı ayrı belirleyebilirsin. Katılımcı sayısından sonraki sıralar kullanılmaz.",11,Muted,false));
        var pointGrid=new UniformGrid{Columns=5,Rows=2,Margin=new Thickness(0,6,0,8)}; pointBoxes=new TextBox[10];
        string[] rankNames=Enumerable.Range(1,10).Select(i=>$"{i}. sıra").ToArray();
        for(int i=0;i<10;i++){var wrap=new StackPanel{Margin=new Thickness(3)};wrap.Children.Add(Label(rankNames[i]));var tb=InputBox(rankPoints[i].ToString());tb.HorizontalContentAlignment=HorizontalAlignment.Center;tb.FontSize=18;pointBoxes[i]=tb;wrap.Children.Add(tb);pointGrid.Children.Add(wrap);}
        s.Children.Add(pointGrid);
        var savePoints=ActionButton("PUANLARI KAYDET",false);savePoints.Margin=new Thickness(0,0,0,12);savePoints.Click+=(a,e)=>{var vals=new int[10];for(int i=0;i<10;i++){if(!int.TryParse(pointBoxes[i].Text,out vals[i])||vals[i]<0||vals[i]>1000){MessageBox.Show("Puanlar 0 ile 1000 arasında tam sayı olmalı.");return;}}rankPoints=vals;SavePreferences();MessageBox.Show("Sıralama puanları kaydedildi.");};s.Children.Add(savePoints);
        s.Children.Add(Label("KENDİ SAYISAL SORUNU EKLE"));
        var customCategory=InputBox("Özel sorular"); customCategory.Margin=new Thickness(0,6,0,6); s.Children.Add(customCategory);
        var customQuestion=InputBox("Sorunu yaz (ör. Everest Dağı kaç metredir?)"); customQuestion.Margin=new Thickness(0,0,0,6); s.Children.Add(customQuestion);
        var customAnswer=InputBox("Gerçek sayısal cevap"); customAnswer.Margin=new Thickness(0,0,0,6); s.Children.Add(customAnswer);
        var addCustom=ActionButton("+ SORUYU SORU HAVUZUNA EKLE",false); addCustom.Click+=(a,e)=>{
            if(string.IsNullOrWhiteSpace(customQuestion.Text)||!double.TryParse(customAnswer.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),out var answer)){MessageBox.Show("Soru ve geçerli sayısal cevap gir.");return;}
            var q=new Question{c=string.IsNullOrWhiteSpace(customCategory.Text)?"Özel sorular":customCategory.Text.Trim(),q=customQuestion.Text.Trim(),a=answer}; bank.Add(q);
            var user=Path.Combine(dataDir,"questions.json");File.WriteAllText(user,JsonSerializer.Serialize(bank,new JsonSerializerOptions{WriteIndented=true}));MessageBox.Show("Soru eklendi.");
        }; s.Children.Add(addCustom);
        var utilityRow=new WrapPanel{Margin=new Thickness(0,10,0,0)};var backup=ActionButton("YEDEK OLUŞTUR",false);backup.Click+=(a,e)=>ExportBackup();utilityRow.Children.Add(backup);var fav=ActionButton($"FAVORİ SORULAR ({favoriteQuestions.Count})",false);fav.Margin=new Thickness(8,0,0,0);fav.Click+=(a,e)=>MessageBox.Show(favoriteQuestions.Count==0?"Henüz favori soru yok.":string.Join("\n\n",favoriteQuestions),"Favori sorular");utilityRow.Children.Add(fav);var resetHistory=ActionButton("SORU GEÇMİŞİNİ SIFIRLA",false);resetHistory.Margin=new Thickness(8,0,0,0);resetHistory.Click+=(a,e)=>ResetUsedQuestions();utilityRow.Children.Add(resetHistory);s.Children.Add(utilityRow);
        var back=ActionButton("← OYUN KURULUMUNA DÖN",true);back.Margin=new Thickness(0,18,0,0);back.Click+=(a,e)=>{SavePreferences();ApplyTheme();ShowSetup();};s.Children.Add(back);
    }
    void AddToggle(Panel host,string label,bool value,Action<bool> set,bool enabled=true){var b=ActionButton($"{label}: {(value?"AÇIK":"KAPALI")}",value);b.IsEnabled=enabled;b.Margin=new Thickness(0,8,8,8);b.Click+=(s,e)=>{set(!value);SavePreferences();ShowSettings();};host.Children.Add(b);}
    void ShowLeaderboard(){LoadStats();Root.Children.Clear();page=NewPage();Root.Children.Add(page);page.Children.Add(Header());page.Children.Add(TitleBlock("EN İYİLER","Liderlik tablosu","Oyuncuların kalıcı yarışma istatistikleri."));var card=Card();page.Children.Add(card);var sp=new StackPanel();card.Child=sp;foreach(var x in stats.OrderByDescending(x=>x.Value.Points).Take(20))sp.Children.Add(Text($"{x.Key}   ·   {x.Value.Points} puan   ·   {x.Value.Wins} birincilik   ·   {x.Value.Games} oyun",16,TextMain,true));if(stats.Count==0)sp.Children.Add(Text("Henüz kayıt yok. İlk oyunu tamamla!",15,Muted,false));var b=ActionButton("← GERİ",true);b.Margin=new Thickness(0,16,0,0);b.Click+=(s,e)=>ShowSetup();sp.Children.Add(b);}

    void StartGame(){
        players=nameBoxes.Select(x=>x.Text.Trim()).Select((x,i)=>string.IsNullOrWhiteSpace(x)?$"Oyuncu {i+1}":x).ToList();
        if(players.Select(x=>x.ToLowerInvariant()).Distinct().Count()!=players.Count){MessageBox.Show("Oyuncu isimleri farklı olmalı.");return;}
        totalRounds=int.Parse(questionCountBox?.SelectedItem?.ToString()??"10");if(gameMode=="Maraton")totalRounds=Math.Max(totalRounds,50);
        var available=bank.Where(x=>selectedCategories.Contains(x.c)).ToList();
        if(available.Count==0){MessageBox.Show("Seçtiğiniz kategorilerde soru bulunamadı.");return;}
        var fresh=available.Where(q=>!usedQuestionKeys.Contains(QuestionKey(q))).ToList();
        if(fresh.Count==0){if(MessageBox.Show("Seçtiğiniz kategorilerde daha önce sorulmamış soru kalmadı. Soru geçmişini sıfırlayıp yeniden başlatmak ister misiniz?","Yeni soru kalmadı",MessageBoxButton.YesNo,MessageBoxImage.Information)!=MessageBoxResult.Yes)return;usedQuestionKeys.Clear();SaveUsedQuestions();fresh=available.ToList();}
        if(fresh.Count<totalRounds){if(MessageBox.Show($"Tekrar edilmemiş yalnızca {fresh.Count} soru kaldı. Aynı soruları tekrarlamamak için oyun {fresh.Count} soruyla başlatılsın mı?","Soru sayısı ayarlanıyor",MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes)return;totalRounds=fresh.Count;}
        gameQuestions=PickBalancedQuestions(fresh,totalRounds);scores=players.Select(_=>0).ToList();round=0;roundStarterOffset=0;ShowGame();LoadRound();
    }
    static string QuestionStyleKey(Question q)
    {
        var s=(q.q??"").ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
        if(s.Contains("yüz ölçümü")||s.Contains("toplam alan")||s.Contains("km² alan")) return "ülke-yüzölçümü";
        if(s.Contains("telefon")&&(s.Contains("kod")||s.Contains("aran"))) return "telefon-kodu";
        if(s.Contains("kara sınırı")||s.Contains("komşu ülke")) return "kara-komşusu-sayısı";
        if(s.Contains("saat dilimi")) return "saat-dilimi";
        if(s.Contains("kaç farklı dil")||s.Contains("dil listelen")||s.Contains("dil kayıtlı")||s.Contains("ilişkilendirilen dil")) return "dil-sayısı";
        if(s.Contains("idari bölge")||s.Contains("idari birim")||s.Contains("eyalet, il veya bölge")) return "idari-birim-sayısı";
        return (q.c??"").Trim().ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
    }

    List<Question> PickBalancedQuestions(List<Question> available,int count)
    {
        // Son altı soruda aynı konu/şablon türünü yeniden seçme; havuz daralırsa en eski kısıtı sırayla gevşet.
        var remaining=available.OrderBy(_=>Random.Shared.Next()).ToList();
        var result=new List<Question>();
        var recentStyles=new Queue<string>();
        while(result.Count<count && remaining.Count>0)
        {
            var blocked=recentStyles.ToList();
            var eligible=remaining.Where(q=>!blocked.Contains(QuestionStyleKey(q),StringComparer.Ordinal)).ToList();
            while(eligible.Count==0 && blocked.Count>0)
            {
                blocked.RemoveAt(0);
                eligible=remaining.Where(q=>!blocked.Contains(QuestionStyleKey(q),StringComparer.Ordinal)).ToList();
            }
            if(eligible.Count==0) eligible=remaining;
            var picked=eligible[Random.Shared.Next(eligible.Count)];
            result.Add(picked);
            remaining.Remove(picked);
            recentStyles.Enqueue(QuestionStyleKey(picked));
            if(recentStyles.Count>6) recentStyles.Dequeue();
        }
        foreach(var q in result)usedQuestionKeys.Add(QuestionKey(q));
        SaveUsedQuestions();
        return result;
    }

    void ShowGame(){Root.Children.Clear();page=NewPage();Root.Children.Add(page);page.Children.Add(Header());var head=new StackPanel{Margin=new Thickness(0,3,0,8)};roundText=Text("SORU",12,Accent,true);head.Children.Add(roundText);questionText=Text("",22,TextMain,true);questionText.Margin=new Thickness(0,4,0,4);head.Children.Add(questionText);categoryText=Text("",12,Muted,false);head.Children.Add(categoryText);page.Children.Add(head);
        var cols=new Grid();cols.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.3,GridUnitType.Star)});cols.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(.7,GridUnitType.Star)});page.Children.Add(cols);var pc=Card();pc.Padding=new Thickness(18);pc.Margin=new Thickness(0,0,10,0);Grid.SetColumn(pc,0);cols.Children.Add(pc);var p=new StackPanel();pc.Child=p;p.Children.Add(Text("CEVAP SIRASI",11,Accent,true));turnName=Text("",24,TextMain,true);p.Children.Add(turnName);timerText=Text("",24,Accent,true);p.Children.Add(timerText);p.Children.Add(Text("Tahminini gir. Cevaplar diğer oyunculardan gizlidir.",13,Muted,false));guessBox=InputBox("");guessBox.FontSize=22;guessBox.Height=48;guessBox.Margin=new Thickness(0,8,0,10);p.Children.Add(guessBox);submitButton=ActionButton("CEVABI KİLİTLE",true);submitButton.Click+=(s,e)=>SubmitGuess();p.Children.Add(submitButton);notice=Text("",13,Accent,true);p.Children.Add(notice);nextTurnButton=ActionButton("SIRADAKİ OYUNCU →",false);nextTurnButton.Visibility=Visibility.Collapsed;nextTurnButton.Margin=new Thickness(0,10,0,0);nextTurnButton.Click+=(s,e)=>NextTurn();p.Children.Add(nextTurnButton);rewardPanel=new StackPanel{Margin=new Thickness(0,12,0,0)};p.Children.Add(rewardPanel);var controlRow=new WrapPanel{Margin=new Thickness(0,8,0,0)};var pause=ActionButton("Ⅱ DURAKLAT",false);pause.Click+=(s,e)=>TogglePause(pause);controlRow.Children.Add(pause);var favorite=ActionButton("☆ FAVORİYE EKLE",false);favorite.Margin=new Thickness(8,0,0,0);favorite.Click+=(s,e)=>{var q=gameQuestions[round];var key=q.c+"|"+q.q;if(favoriteQuestions.Add(key)){SaveFavorites();favorite.Content="★ FAVORİDE";}else{favoriteQuestions.Remove(key);SaveFavorites();favorite.Content="☆ FAVORİYE EKLE";}};controlRow.Children.Add(favorite);p.Children.Add(controlRow);
        var sc=Card();sc.Padding=new Thickness(14);Grid.SetColumn(sc,1);cols.Children.Add(sc);var ss=new StackPanel();sc.Child=ss;ss.Children.Add(Text("PUAN TABLOSU",15,TextMain,true));scorePanel=Text("",14,Muted,false);ss.Children.Add(scorePanel);revealPanel=Card();revealPanel.Padding=new Thickness(10);revealPanel.Margin=new Thickness(0,10,0,0);revealPanel.Visibility=Visibility.Collapsed;ss.Children.Add(revealPanel);
    }
    void TogglePause(Button button){if(turnTimer==null && secondsPerTurn>0 && !isPaused)return;if(!isPaused){turnTimer?.Stop();isPaused=true;button.Content="▶ DEVAM ET";notice!.Text="Oyun duraklatıldı.";guessBox!.IsEnabled=false;submitButton!.IsEnabled=false;}else{isPaused=false;button.Content="Ⅱ DURAKLAT";guessBox!.IsEnabled=true;submitButton!.IsEnabled=true;turnTimer?.Start();notice!.Text="Devam ediyor.";}}
    void LoadRound(){StopTimer();isPaused=false;if(round>=totalRounds){FinishGame();return;}turn=0;roundStarter=(roundStarterOffset+round)%players.Count;guesses=Enumerable.Repeat<double?>(null,players.Count).ToList();var q=gameQuestions[round];questionText!.Text=q.q;categoryText!.Text=q.c.ToUpperInvariant();roundText!.Text=$"SORU {round+1} / {totalRounds}   ·   BU TUR BAŞLAYAN: {players[roundStarter]}"+(doubleFinal&&round==totalRounds-1?"   ·   FİNAL 2X":"");revealPanel!.Visibility=Visibility.Collapsed;UpdateScores();ShowTurn();}
    void ShowTurn(){turnName!.Text=players[(roundStarter+turn)%players.Count];RenderTurnRewards();guessBox!.Text="";guessBox.IsEnabled=true;submitButton!.IsEnabled=true;notice!.Text="";nextTurnButton!.Visibility=Visibility.Collapsed;StartTimer();}
    void RenderTurnRewards(){
        if(rewardPanel==null)return;rewardPanel.Children.Clear();int playerIndex=(roundStarter+turn)%players.Count;string owner=players[playerIndex];
        if(!playerRewards.TryGetValue(owner,out var items)||items.Count==0){rewardPanel.Children.Add(Text("🔒 Bu oyuncunun kullanılabilir avantajı yok.",11,Muted,false));return;}
        rewardPanel.Children.Add(Text("🔒 SADECE SANA ÖZEL AVANTAJLAR",11,BrushFrom("#FFD783"),true));
        foreach(var reward in items.ToList()){var b=ActionButton(reward+"  ·  KULLAN",false);b.Margin=new Thickness(0,4,0,4);b.Click+=(s,e)=>UsePlayerReward(owner,reward);rewardPanel.Children.Add(b);}
    }
    void UsePlayerReward(string owner,string reward){
        if(!playerRewards.TryGetValue(owner,out var items)||!items.Remove(reward))return;int idx=(roundStarter+turn)%players.Count;string message="Ödül kullanıldı.";
        int Rival(){var rivals=Enumerable.Range(0,players.Count).Where(i=>i!=idx).ToList();if(rivals.Count==0)return idx;var choice=MessageBox.Show("İlk rakibe uygulansın mı?\\n\\n"+players[rivals[0]],"Rakip seçimi",MessageBoxButton.YesNoCancel,MessageBoxImage.Question);return choice==MessageBoxResult.Yes?rivals[0]:idx;}
        switch(reward){
            case "+2 PUAN":scores[idx]+=2;message="2 puan kazandın.";break;
            case "+5 PUAN":scores[idx]+=5;message="5 puan kazandın.";break;
            case "-5 PUAN":scores[idx]-=5;message="5 puan kaybettin.";break;
            case "RAKİP -2 PUAN":case "RAKİP -3 PUAN":{int target=Rival();int loss=reward.Contains("-3")?3:2;scores[target]-=loss;message=players[target]+" oyuncusundan "+loss+" puan düşüldü.";break;}
            case "X2 PUAN":doubleNextRound.Add(idx);message="Bu soruda kazanacağın puan iki katına çıkacak.";break;
            case "PUAN TRANSFERİ":{int target=Rival();if(target!=idx){scores[idx]+=2;scores[target]-=2;message=players[target]+" oyuncusundan 2 puan aldın.";}break;}
            case "İPUCU":case "GÜÇLÜ İPUCU":{double a=gameQuestions[round].a;double step=reward=="İPUCU"?100:10;double low=Math.Floor(a/step)*step;message=$"Cevap {low:N0} ile {low+step:N0} arasında.";break;}
            case "SORU DEĞİŞTİRME":{var pool=bank.Where(q=>!usedQuestionKeys.Contains(QuestionKey(q))&&!gameQuestions.Take(round+1).Any(x=>QuestionKey(x)==QuestionKey(q))).ToList();if(pool.Count>0){var q=pool[Random.Shared.Next(pool.Count)];gameQuestions[round]=q;questionText!.Text=q.q;categoryText!.Text=q.c.ToUpperInvariant();message="Soru değiştirildi.";}else message="Yeni soru bulunamadı.";break;}
            case "+10 SANİYE":if(secondsPerTurn>0){timeLeft+=10;timerText!.Text=$"00:{timeLeft:00}";message="10 saniye eklendi.";}else message="Süre sınırsız olduğu için süre bonusu kullanılmadı.";break;
            case "KATEGORİ SEÇİMİ":message="Kategori avantajı bu sürümde soru değiştirme olarak kullanılabilir.";break;
            case "RAKİP -5 SANİYE":message="Rakip süre cezası sonraki güncellemede etkinleştirilecek.";break;
            case "ŞANS BONUSU":doubleNextRound.Add(idx);message="Şans bonusu: bu soruda puanın iki katına çıkacak.";break;
            case "PUAN KORUMASI":message="Puan koruması bu sürümde henüz etkin değil.";break;
            case "-5 SANİYE CEZASI":message="Süre cezası bu sürümde henüz etkin değil.";break;
        }
        if(items.Count==0)playerRewards.Remove(owner);SavePlayerRewards();RenderTurnRewards();UpdateScores();notice!.Text=message;
    }
    void StartTimer(){StopTimer();if(secondsPerTurn<=0){timerText!.Text="SÜRESİZ";return;}timeLeft=secondsPerTurn;timerText!.Text=$"00:{timeLeft:00}";turnTimer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(1)};turnTimer.Tick+=(s,e)=>{timeLeft--;timerText!.Text=$"00:{Math.Max(0,timeLeft):00}";if(timeLeft>0 && timeLeft<=5 && countdownSoundsEnabled)Sound("countdown.wav");if(timeLeft<=0){StopTimer();notice!.Text="Süre doldu. Cevap kilitlendi.";guessBox!.Text=string.IsNullOrWhiteSpace(guessBox.Text)?"0":guessBox.Text;SubmitGuess(true);}};turnTimer.Start();}
    void StopTimer(){if(turnTimer!=null){turnTimer.Stop();turnTimer=null;}}
    void SubmitGuess(bool timeout=false){if(!double.TryParse(guessBox!.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),out var value)&&!double.TryParse(guessBox.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out value)){if(!timeout)MessageBox.Show("Lütfen geçerli bir sayı girin.");return;}StopTimer();int idx=(roundStarter+turn)%players.Count;guesses[idx]=value;guessBox.IsEnabled=false;submitButton!.IsEnabled=false;notice!.Text=$"{players[idx]} cevabını kilitledi.";Sound("lock.wav");if(turn<players.Count-1)nextTurnButton!.Visibility=Visibility.Visible;else RevealRound();}
    void NextTurn(){turn++;ShowTurn();}
    void RevealRound(){StopTimer();Sound("reveal.wav");double answer=gameQuestions[round].a;var ranked=players.Select((n,i)=>new Result(n,guesses[i]!.Value,Math.Abs(guesses[i]!.Value-answer),i)).OrderBy(x=>x.Diff).ToList();var pts=rankPoints;double? last=null;int rank=-1;foreach(var r in ranked){if(last==null||r.Diff!=last.Value)rank=ranked.IndexOf(r);r.Points=pts[Math.Min(rank,pts.Length-1)];if(doubleFinal&&round==totalRounds-1)r.Points*=2;if(gameMode.StartsWith("Risk",StringComparison.OrdinalIgnoreCase))r.Points*=2;if(doubleNextRound.Contains(r.Index))r.Points*=2;scores[r.Index]+=r.Points;last=r.Diff;}revealPanel!.Visibility=Visibility.Visible;var box=new StackPanel();revealPanel.Child=box;box.Children.Add(Text($"GERÇEK CEVAP: {answer:N2}",17,TextMain,true));foreach(var r in ranked)box.Children.Add(Text($"{ranked.IndexOf(r)+1}. {r.Name}: {r.Guess:N2}  (+{r.Points})",12,TextMain,true));var next=ActionButton(round==totalRounds-1?"ŞAMPİYONU GÖR 🏆":"SONRAKİ SORU →",true);next.Height=40;next.Margin=new Thickness(0,8,0,0);next.Click+=(s,e)=>{round++;LoadRound();};box.Children.Add(next);doubleNextRound.Clear();UpdateScores();}
    void UpdateScores(){if(scorePanel!=null)scorePanel.Text=string.Join("\n\n",players.Select((p,i)=>$"{p}     {scores[i]} puan"));}

    void ResolveTieBreak()
    {
        // Beraberlik varsa yalnızca en yüksek puandaki oyuncular ek sayı tahmini sorularına katılır.
        while(true)
        {
            int best = scores.Max();
            var tied = Enumerable.Range(0, players.Count).Where(i => scores[i] == best).ToList();
            if(tied.Count < 2) return;
            var pool = bank.Where(q => selectedCategories.Contains(q.c) && !usedQuestionKeys.Contains(QuestionKey(q))).ToList();
            if(pool.Count == 0) { MessageBox.Show("Eşitliği bozmak için tekrar edilmemiş soru kalmadı. Aynı soruyu tekrar ettirmemek için maç berabere tamamlanacak."); return; }
            var q = pool[Random.Shared.Next(pool.Count)];
            usedQuestionKeys.Add(QuestionKey(q));SaveUsedQuestions();
            var entries = new List<(int Index,double Guess)>();
            foreach(int idx in tied)
            {
                var guess = AskTieBreakGuess(players[idx], q);
                if(guess == null) guess = 0;
                entries.Add((idx, guess.Value));
            }
            double diff = entries.Min(x => Math.Abs(x.Guess-q.a));
            var winners = entries.Where(x => Math.Abs(x.Guess-q.a) == diff).Select(x=>x.Index).ToList();
            var summary = $"EŞİTLİK BOZMA SORUSU\n\n{q.q}\n\nGerçek cevap: {q.a:N2}\n\n" + string.Join("\n", entries.OrderBy(x=>Math.Abs(x.Guess-q.a)).Select(x=>$"{players[x.Index]}: {x.Guess:N2}"));
            if(winners.Count == 1)
            {
                MessageBox.Show(summary + $"\n\n🏆 ŞAMPİYON: {players[winners[0]]}", "Şampiyonluk eşitlik bozması", MessageBoxButton.OK, MessageBoxImage.Information);
                foreach(int i in tied.Where(i=>i!=winners[0])) scores[i] = Math.Min(scores[i], best-1);
                return;
            }
            MessageBox.Show(summary + "\n\nYine eşitlik var! Eşit kalan oyuncular yeni bir soruyla devam edecek.", "Eşitlik devam ediyor", MessageBoxButton.OK, MessageBoxImage.Information);
            // En yakın tahmin yapan eşit oyuncularla bir sonraki tur devam eder.
            foreach(int i in tied.Where(i=>!winners.Contains(i))) scores[i] = best-1;
        }
    }

    double? AskTieBreakGuess(string player, Question q)
    {
        var dlg = new Window { Title="Şampiyonluk eşitlik bozması", Width=520, Height=300, WindowStartupLocation=WindowStartupLocation.CenterOwner, Owner=this, ResizeMode=ResizeMode.NoResize, Background=Bg };
        var panel = new StackPanel { Margin=new Thickness(22) };
        panel.Children.Add(Text("ŞAMPİYONLUK SORUSU",12,Accent,true));
        panel.Children.Add(Text(player + " tahminini gir",20,TextMain,true));
        panel.Children.Add(Text(q.q,18,TextMain,true));
        var input=InputBox(""); input.Margin=new Thickness(0,12,0,10); panel.Children.Add(input);
        var ok=ActionButton("TAHMİNİ KİLİTLE",true); ok.Click+=(s,e)=>{ if(double.TryParse(input.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),out var v) || double.TryParse(input.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out v)){dlg.Tag=v;dlg.DialogResult=true;}else MessageBox.Show("Geçerli bir sayı gir.");}; panel.Children.Add(ok); dlg.Content=panel; return dlg.ShowDialog()==true ? (double)dlg.Tag : null;
    }

    void FinishGame(){StopTimer();ResolveTieBreak();Root.Children.Clear();page=NewPage();Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});page.Children.Add(Header());page.Children.Add(TitleBlock("YARIŞMA TAMAMLANDI","🏆 Şampiyon belli oldu!","Tebrikler! Sonuçlar kaydedildi."));var card=Card();page.Children.Add(card);var sp=new StackPanel();card.Child=sp;var sorted=players.Select((p,i)=>new{Name=p,Score=scores[i]}).OrderByDescending(x=>x.Score).ToList();for(int i=0;i<sorted.Count;i++){var r=sorted[i];sp.Children.Add(Text($"{(i==0?"🏆":"")}{i+1}. {r.Name}   ·   {r.Score} PUAN",20,i==0?Accent:TextMain,true));if(!stats.ContainsKey(r.Name))stats[r.Name]=new();stats[r.Name].Games++;stats[r.Name].Points+=r.Score;if(i==0)stats[r.Name].Wins++;}SaveStats();
        // Şampiyon ödül çarkı: kazanılan ödül sonraki maç için oyuncunun özel envanterine kaydedilir.
        var wheelCard=Card();wheelCard.Margin=new Thickness(0,16,0,0);var wheelStack=new StackPanel();wheelCard.Child=wheelStack;page.Children.Add(wheelCard);
        wheelStack.Children.Add(Text("🏆 ŞAMPİYONUN ÖDÜL ÇARKI",18,BrushFrom("#FFD783"),true));
        wheelStack.Children.Add(Text(sorted[0].Name+" için 16 farklı ödülden biri! Ödül sonraki oyunda yalnızca sahibinin sırası geldiğinde kullanılabilir.",12,Muted,false));
        var wheelFace=new Border{Width=210,Height=210,CornerRadius=new CornerRadius(105),BorderThickness=new Thickness(7),BorderBrush=BrushFrom("#C59B51"),Background=new LinearGradientBrush(ColorFrom("#253D65"),ColorFrom("#9B6C32"),45),HorizontalAlignment=HorizontalAlignment.Center,Margin=new Thickness(0,12,0,12),Child=Text("🎡",92,BrushFrom("#FFE1A0"),true)};wheelStack.Children.Add(wheelFace);
        var spin=ActionButton("🎯 ÇARKI ÇEVİR",true);spin.Height=48;wheelStack.Children.Add(spin);var wheelResult=Text("Henüz ödül kazanılmadı.",15,BrushFrom("#FFE1A0"),true);wheelResult.HorizontalAlignment=HorizontalAlignment.Center;wheelStack.Children.Add(wheelResult);
        spin.Click+=(s,e)=>{spin.IsEnabled=false;var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(180)};int ticks=0;timer.Tick+=(ts,te)=>{ticks++;wheelFace.RenderTransform=new RotateTransform(ticks*35);if(ticks>=18){timer.Stop();var prize=wheelRewards[Random.Shared.Next(wheelRewards.Length)];if(!playerRewards.ContainsKey(sorted[0].Name))playerRewards[sorted[0].Name]=new List<string>();playerRewards[sorted[0].Name].Add(prize);SavePlayerRewards();wheelResult.Text="🎉 "+sorted[0].Name+" kazandı: "+prize+" (sonraki oyunda envanterinde)";spin.Content="ÖDÜL KAZANILDI";}};timer.Start();};
        try{var hist=Path.Combine(dataDir,"game_history.txt");File.AppendAllText(hist,$"{DateTime.Now:yyyy-MM-dd HH:mm} | {gameMode} | "+string.Join(", ",sorted.Select(x=>$"{x.Name}:{x.Score}"))+Environment.NewLine);}catch{}var again=ActionButton("RÖVANŞ / YENİ OYUN",true);again.Margin=new Thickness(0,18,0,0);again.Click+=(s,e)=>ShowSetup();sp.Children.Add(again);var board=ActionButton("LİDERLİK TABLOSU",false);board.Margin=new Thickness(0,8,0,0);board.Click+=(s,e)=>ShowLeaderboard();sp.Children.Add(board);}

    StackPanel NewPage()=>new(){Margin=new Thickness(24,20,24,26),VerticalAlignment=VerticalAlignment.Top};Border Card()=>new(){Background=Panel,BorderBrush=Muted,BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(18),Padding=new Thickness(20)};StackPanel Header(){var r=new StackPanel{Orientation=Orientation.Horizontal,Margin=new Thickness(0,0,0,8)};r.Children.Add(new Border{Width=42,Height=42,CornerRadius=new CornerRadius(12),Background=Accent,Child=Text("TA",16,Bg,true),Margin=new Thickness(0,0,10,0)});var l=new StackPanel();l.Children.Add(Text("SAYI TAHMİN YARIŞMASI",10,Accent,true));l.Children.Add(Text("TAHMİN ARENASI 1.3",20,TextMain,true));r.Children.Add(l);return r;}
    StackPanel TitleBlock(string e,string t,string sub){var s=new StackPanel{Margin=new Thickness(0,8,0,12)};s.Children.Add(Text(e,10,Accent,true));s.Children.Add(Text(t,27,TextMain,true));s.Children.Add(Text(sub,13,Muted,false));return s;}
    TextBlock Label(string t)=>Text(t,11,Accent,true);TextBlock Text(string t,double z,Brush b,bool bold)=>new(){Text=t,FontSize=z,Foreground=b,FontWeight=bold?FontWeights.Bold:FontWeights.Normal,TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,3,0,3)};
    TextBox InputBox(string value)=>new(){Text=value,Height=38,FontSize=14,Padding=new Thickness(9),Background=BrushFrom(darkTheme?"#101D2D":"#F5F8FB"),Foreground=TextMain,BorderBrush=Muted};
    Button ActionButton(string label,bool primary){return new Button{Content=label,Height=44,FontSize=13,FontWeight=FontWeights.Bold,Foreground=TextMain,Background=primary?Accent:Panel,BorderBrush=primary?Accent:Muted,BorderThickness=new Thickness(1),Padding=new Thickness(13,7,13,7),Cursor=System.Windows.Input.Cursors.Hand};}
    record Question{public string c{get;set;}="";public string q{get;set;}="";public double a{get;set;}}
    class Result(string name,double guess,double diff,int index){public string Name=name;public double Guess=guess;public double Diff=diff;public int Index=index;public int Points;}
    class Preferences{public int Seconds{get;set;}=20;public bool Dark{get;set;}=true;public bool Sounds{get;set;}=true;public bool Music{get;set;}=false;public bool DoubleFinal{get;set;}=true;public bool CountdownSounds{get;set;}=true;public int[] RankPoints{get;set;}=new[]{5,4,3,2,1,0,0,0,0,0};}
    class CosmeticSave{public int Gold{get;set;}=5000;public List<string> Avatars{get;set;}=new(){"Şövalye"};public List<string> Frames{get;set;}=new(){"Bakır"};public List<string>? Effects{get;set;}=new(){"Gökkuşağı"};public string SelectedAvatar{get;set;}="Şövalye";public string SelectedFrame{get;set;}="Bakır";public string? SelectedEffect{get;set;}="Gökkuşağı";}
    class PlayerStats{public int Points{get;set;}public int Wins{get;set;}public int Games{get;set;}}
}

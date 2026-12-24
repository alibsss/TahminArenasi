using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Threading;
using System.Media;
using System.Windows.Media.Animation;

namespace TahminArenasi;

public partial class MainWindow : Window
{
    readonly string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi");
    string dataPath = "";
    List<Question> bank = new(); List<Question> gameQuestions = new(); List<string> players = new(); List<int> scores = new(); List<double?> guesses = new();
    Dictionary<string, PlayerStats> stats = new();
    HashSet<string> selectedCategories = new(StringComparer.OrdinalIgnoreCase);
    int round, turn, totalRounds, roundStarter, secondsPerTurn = 20, timeLeft;
    readonly HashSet<int> eliminatedPlayers = new();
    readonly Dictionary<int,int> teamAssignments = new();
    string gameMode = "Klasik"; bool isPaused = false; HashSet<string> favoriteQuestions = new(StringComparer.Ordinal);
    HashSet<string> usedQuestionKeys = new(StringComparer.Ordinal);
    bool darkTheme = true, soundsEnabled = true, musicEnabled = false, doubleFinal = true, countdownSoundsEnabled = true;
    int roundStarterOffset = 0;
    Dictionary<string,List<string>> playerRewards = new(StringComparer.OrdinalIgnoreCase);
    readonly string rewardsPath;
    readonly string[] wheelRewards = { "+2 PUAN", "+5 PUAN", "-5 PUAN", "RAKİP -2 PUAN", "RAKİP -3 PUAN", "X2 PUAN", "PUAN TRANSFERİ", "İPUCU", "GÜÇLÜ İPUCU", "SORU DEĞİŞTİRME", "+10 SANİYE" };
    HashSet<int> doubleNextRound = new();
    int[] rankPoints = new[]{5,4,3,2,1,0,0,0,0,0};
    TextBox[] pointBoxes = Array.Empty<TextBox>();
    DispatcherTimer? turnTimer;
    StackPanel page = new();
    TextBlock? questionText, categoryText, roundText, turnName, scorePanel, notice, timerText;
    Border? questionStage; TextBlock? questionEffectGlyph;
    Border? scoreCard;
    StackPanel? rewardPanel;
    TextBox? guessBox; Button? submitButton, nextTurnButton; Border? revealPanel;
    ComboBox[] nameBoxes = Array.Empty<ComboBox>(); ComboBox? playerCountBox, questionCountBox;
    List<string> previousPlayerNames = new();
    readonly string playerNamesPath;
    readonly List<Button> categoryButtons = new();
    Brush Bg => BrushFrom(darkTheme ? "#0A1020" : "#F3F5FA");
    Brush Panel => BrushFrom(darkTheme ? "#151F35" : "#FFFFFF");
    Brush Accent => BrushFrom(darkTheme ? "#8B7CFF" : "#6554D9");
    Brush TextMain => BrushFrom(darkTheme ? "#F5F6FF" : "#182238");
    Brush Muted => BrushFrom(darkTheme ? "#9EABC5" : "#68758D");

    public MainWindow()
    {
        InitializeComponent(); Root.AddHandler(TextBox.TextChangedEvent, new TextChangedEventHandler(ForceUppercaseInput), true); Title = "TAHMİN ARENASI 1.3 YENİ KURULUM · ÇARK VE SIRA"; dataPath = Path.Combine(dataDir, "scores.json"); rewardsPath = Path.Combine(dataDir, "player_rewards.json"); playerNamesPath = Path.Combine(dataDir, "player_names.json"); Directory.CreateDirectory(dataDir);
        LoadPlayerNames(); LoadPreferences(); LoadUsedQuestions(); LoadBank(); LoadStats(); LoadFavorites(); LoadPlayerRewards(); LoadEconomy(); LoadProfiles(); ApplyTheme(); ShowSetup();
    }
    static Brush BrushFrom(string c) => new SolidColorBrush((Color)ColorConverter.ConvertFromString(c));
    void LoadPreferences(){try{var p=JsonSerializer.Deserialize<Preferences>(File.ReadAllText(Path.Combine(dataDir,"settings.json")));if(p!=null){secondsPerTurn=p.Seconds;darkTheme=p.Dark;soundsEnabled=p.Sounds;musicEnabled=p.Music;doubleFinal=p.DoubleFinal;countdownSoundsEnabled=p.CountdownSounds; if(p.RankPoints!=null && p.RankPoints.Length>0){rankPoints=Enumerable.Range(0,10).Select(i=>i<p.RankPoints.Length?p.RankPoints[i]:0).ToArray();}}}catch{}}
    void SavePreferences(){Directory.CreateDirectory(dataDir);File.WriteAllText(Path.Combine(dataDir,"settings.json"),JsonSerializer.Serialize(new Preferences{Seconds=secondsPerTurn,Dark=darkTheme,Sounds=soundsEnabled,Music=musicEnabled,DoubleFinal=doubleFinal,CountdownSounds=countdownSoundsEnabled,RankPoints=rankPoints},new JsonSerializerOptions{WriteIndented=true}));}
    void ApplyTheme(){Background=Bg; if(Root!=null){Root.Background=darkTheme?new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#090F1D"),0),new GradientStop(ColorFrom("#111B31"),0.55),new GradientStop(ColorFrom("#17213A"),1)},35):new LinearGradientBrush(ColorFrom("#F4F6FB"),ColorFrom("#E8EDF7"),35);}}
    List<Question> ReadQuestionList(string path)
    {
        try
        {
            if (!File.Exists(path)) return new List<Question>();
            return JsonSerializer.Deserialize<List<Question>>(File.ReadAllText(path)) ?? new List<Question>();
        }
        catch (Exception ex)
        {
            System.Diagnostics.Debug.WriteLine("Soru dosyası okunamadı: " + path + " | " + ex.Message);
            return new List<Question>();
        }
    }

    void LoadBank()
    {
        var user = Path.Combine(dataDir, "questions.json");
        var bundled = Path.Combine(AppContext.BaseDirectory, "questions.json");
        var userBank = ReadQuestionList(user);
        var bundledBank = ReadQuestionList(bundled);

        // Kurulumda içerik dosyası yanlışlıkla kopyalanmamış olsa bile gömülü yedekten yükle.
        if (bundledBank.Count == 0)
        {
            try
            {
                using var stream = typeof(MainWindow).Assembly.GetManifestResourceStream("TahminArenasi.questions.json");
                if (stream != null)
                {
                    using var reader = new StreamReader(stream);
                    bundledBank = JsonSerializer.Deserialize<List<Question>>(reader.ReadToEnd()) ?? new List<Question>();
                }
            }
            catch (Exception ex)
            {
                System.Diagnostics.Debug.WriteLine("Gömülü soru havuzu okunamadı: " + ex.Message);
            }
        }

        var source = userBank.Concat(bundledBank)
            .Where(x => x != null && !string.IsNullOrWhiteSpace(x.q))
            .GroupBy(x => QuestionKey(x), StringComparer.Ordinal)
            .Select(g => g.First())
            .ToList();

        if (source.Count == 0)
        {
            // Boş/bozuk dosya mevcut soru havuzunun üzerine yazılmasın.
            bank = new List<Question>();
            MessageBox.Show("Soru havuzu yüklenemedi. Kurulum dosyasındaki questions.json bulunamadı veya okunamadı. Mevcut kullanıcı soru dosyan korunmuştur.", "Soru havuzu hatası", MessageBoxButton.OK, MessageBoxImage.Error);
            return;
        }

        bank = source.Where(x => !new[] { "Zihin hesabı", "Ölçü birimleri", "Matematik" }.Contains(x.c, StringComparer.OrdinalIgnoreCase)).ToList();
        Directory.CreateDirectory(dataDir);
        var temp = user + ".tmp";
        File.WriteAllText(temp, JsonSerializer.Serialize(bank, new JsonSerializerOptions { WriteIndented = true }));
        File.Move(temp, user, true);
    }
    static string QuestionKey(Question q) => string.Concat((q.q ?? "").ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR")).Where(char.IsLetterOrDigit));
    void LoadUsedQuestions(){try{var f=Path.Combine(dataDir,"used_questions.json");if(File.Exists(f))usedQuestionKeys=JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(f))??new(StringComparer.Ordinal);}catch{usedQuestionKeys=new(StringComparer.Ordinal);}}
    void SaveUsedQuestions(){try{Directory.CreateDirectory(dataDir);var f=Path.Combine(dataDir,"used_questions.json");var temp=f+".tmp";File.WriteAllText(temp,JsonSerializer.Serialize(usedQuestionKeys.OrderBy(x=>x).ToList(),new JsonSerializerOptions{WriteIndented=true}));File.Move(temp,f,true);}catch(Exception ex){MessageBox.Show("Soru geçmişi kaydedilemedi: "+ex.Message);}}
    void ResetUsedQuestions(){if(MessageBox.Show("Daha önce sorulmuş sorular yeniden kullanılabilir hâle gelecek. Emin misin?","Soru geçmişini sıfırla",MessageBoxButton.YesNo,MessageBoxImage.Warning)!=MessageBoxResult.Yes)return;usedQuestionKeys.Clear();SaveUsedQuestions();ShowSettings();}
    void LoadPlayerRewards(){try{if(File.Exists(rewardsPath))playerRewards=JsonSerializer.Deserialize<Dictionary<string,List<string>>>(File.ReadAllText(rewardsPath))??new(StringComparer.OrdinalIgnoreCase);}catch{playerRewards=new(StringComparer.OrdinalIgnoreCase);}}
    void SavePlayerRewards(){try{Directory.CreateDirectory(dataDir);File.WriteAllText(rewardsPath,JsonSerializer.Serialize(playerRewards,new JsonSerializerOptions{WriteIndented=true}));}catch(Exception ex){MessageBox.Show("Oyuncu ödülleri kaydedilemedi: "+ex.Message);}}
    void LoadPlayerNames()
    {
        try
        {
            if(File.Exists(playerNamesPath))
                previousPlayerNames=(JsonSerializer.Deserialize<List<string>>(File.ReadAllText(playerNamesPath))??new())
                    .Where(x=>!string.IsNullOrWhiteSpace(x))
                    .Select(NormalizePlayerName)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(x=>x,StringComparer.CurrentCultureIgnoreCase)
                    .ToList();
        }
        catch { previousPlayerNames=new(); }
    }
    void SavePlayerNames()
    {
        try
        {
            Directory.CreateDirectory(dataDir);
            File.WriteAllText(playerNamesPath,JsonSerializer.Serialize(previousPlayerNames,new JsonSerializerOptions{WriteIndented=true}));
        }
        catch(Exception ex) { MessageBox.Show("Oyuncu isimleri kaydedilemedi: "+ex.Message); }
    }
    static string NormalizePlayerName(string value)
    {
        var tr=System.Globalization.CultureInfo.GetCultureInfo("tr-TR");
        return (value??"").Trim().ToUpper(tr);
    }
    void ForceUppercaseInput(object? sender, TextChangedEventArgs e)
    {
        if (e.OriginalSource is not TextBox input) return;
        var upper = input.Text.ToUpper(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
        if (input.Text == upper) return;
        int caret = input.CaretIndex;
        input.Text = upper;
        input.CaretIndex = Math.Min(caret, input.Text.Length);
    }
    void LoadFavorites(){try{var f=Path.Combine(dataDir,"favorites.json");if(File.Exists(f))favoriteQuestions=JsonSerializer.Deserialize<HashSet<string>>(File.ReadAllText(f))??new();}catch{favoriteQuestions=new();}}
    void SaveFavorites(){File.WriteAllText(Path.Combine(dataDir,"favorites.json"),JsonSerializer.Serialize(favoriteQuestions,new JsonSerializerOptions{WriteIndented=true}));}
    void ExportBackup(){try{var dlg=new Microsoft.Win32.SaveFileDialog{Filter="Tahmin Arenası yedeği|*.zip",FileName="TahminArenasi_Yedek.zip"};if(dlg.ShowDialog()!=true)return;using var zip=System.IO.Compression.ZipFile.Open(dlg.FileName,System.IO.Compression.ZipArchiveMode.Create);foreach(var f in Directory.GetFiles(dataDir)){var name=Path.GetFileName(f);if(name.EndsWith(".zip"))continue;System.IO.Compression.ZipFileExtensions.CreateEntryFromFile(zip,f,name);}MessageBox.Show("Yedek dosyası oluşturuldu.");}catch(Exception ex){MessageBox.Show("Yedek oluşturulamadı: "+ex.Message);}}
    void LoadStats(){try{var f=Path.Combine(dataDir,"player_stats.json");if(File.Exists(f))stats=JsonSerializer.Deserialize<Dictionary<string,PlayerStats>>(File.ReadAllText(f))??new();}catch{stats=new();}}
    void SaveStats(){File.WriteAllText(Path.Combine(dataDir,"player_stats.json"),JsonSerializer.Serialize(stats,new JsonSerializerOptions{WriteIndented=true}));}
    void Sound(string file){if(!soundsEnabled)return;try{var p=Path.Combine(AppContext.BaseDirectory,file);if(File.Exists(p))new SoundPlayer(p).Play();else SystemSounds.Asterisk.Play();}catch{SystemSounds.Asterisk.Play();}}

    void ShowSetup(){
        StopTimer(); Root.Children.Clear(); page=NewPage(); page.Margin=new Thickness(28,18,28,22);
        var setupLayout = new Grid();
        setupLayout.RowDefinitions.Add(new RowDefinition { Height = new GridLength(1, GridUnitType.Star) });
        setupLayout.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
        var setupScroll = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, CanContentScroll = true, Content = page };
        ScrollViewer.SetVerticalScrollBarVisibility(setupScroll, ScrollBarVisibility.Auto);
        Grid.SetRow(setupScroll, 0); setupLayout.Children.Add(setupScroll);
        Root.Children.Add(setupLayout);
        // Üst gezinme çubuğu
        var nav=new Grid{Margin=new Thickness(0,0,0,18)};
        nav.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});
        nav.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
        var brand=new StackPanel{Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
        var logo=new Border{Width=48,Height=48,CornerRadius=new CornerRadius(15),Background=new LinearGradientBrush(ColorFrom("#12D6C5"),ColorFrom("#2878F0"),45),Child=new TextBlock{Text="TA",FontSize=19,FontWeight=FontWeights.Black,Foreground=BrushFrom("#071525"),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center}};
        brand.Children.Add(logo);var brandText=new StackPanel{Margin=new Thickness(12,0,0,0),VerticalAlignment=VerticalAlignment.Center};brandText.Children.Add(Text("SAYI TAHMİN YARIŞMASI",10,Accent,true));brandText.Children.Add(Text("TAHMİN ARENASI",21,TextMain,true));brand.Children.Add(brandText);nav.Children.Add(brand);
        var navButtons=new StackPanel{Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
        var settings=ActionButton("⚙  AYARLAR",false);settings.Width=126;settings.Height=40;settings.Click+=(s,e)=>ShowSettings();navButtons.Children.Add(settings);
        var statsBtn=ActionButton("🏆  LİDERLİK",false);statsBtn.Width=145;statsBtn.Height=40;statsBtn.Margin=new Thickness(9,0,0,0);statsBtn.Click+=(s,e)=>ShowLeaderboard();navButtons.Children.Add(statsBtn);
        var marketBtn=ActionButton("🛍  TAHMİN MARKET",true);marketBtn.Width=175;marketBtn.Height=40;marketBtn.Margin=new Thickness(9,0,0,0);marketBtn.Click+=(s,e)=>ShowMarket();navButtons.Children.Add(marketBtn);
        Grid.SetColumn(navButtons,1);nav.Children.Add(navButtons);page.Children.Add(nav);

        RenderSetupPlayers(page);

        // Büyük karşılama / oyun başlatma alanı
        var hero=new Border{CornerRadius=new CornerRadius(22),Padding=new Thickness(32,26,32,26),Margin=new Thickness(0,0,0,20),BorderThickness=new Thickness(1),BorderBrush=BrushFrom("#394768"),Background=new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#1B2948"),0),new GradientStop(ColorFrom("#29264F"),0.55),new GradientStop(ColorFrom("#123C4B"),1)},20)};
        var heroGrid=new Grid();heroGrid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.6,GridUnitType.Star)});heroGrid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});hero.Child=heroGrid;
        var heroLeft=new StackPanel{VerticalAlignment=VerticalAlignment.Center};Grid.SetColumn(heroLeft,0);heroGrid.Children.Add(heroLeft);
        var pill=new Border{Background=BrushFrom("#24375A"),CornerRadius=new CornerRadius(14),Padding=new Thickness(12,6,12,6),HorizontalAlignment=HorizontalAlignment.Left,Child=Text("✦  YENİ SEZON",10,BrushFrom("#B9B0FF"),true)};heroLeft.Children.Add(pill);
        var big=Text("TAHMİNİNİ YAP.\nARENANIN ŞAMPİYONU OL.",30,BrushFrom("#FFFFFF"),true);big.Margin=new Thickness(0,12,0,5);heroLeft.Children.Add(big);
        heroLeft.Children.Add(Text("Arkadaşlarınla kapış, puanları topla ve kupayı kazan.",14,BrushFrom("#C1CBE0"),false));
        var heroRight=new Grid{Margin=new Thickness(20,0,0,0),VerticalAlignment=VerticalAlignment.Center};Grid.SetColumn(heroRight,1);heroGrid.Children.Add(heroRight);
        var orb=new Border{Width=146,Height=146,CornerRadius=new CornerRadius(73),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center,BorderThickness=new Thickness(2),BorderBrush=BrushFrom("#8B7CFF"),Background=new RadialGradientBrush(ColorFrom("#34466D"),ColorFrom("#121C33")),Child=new TextBlock{Text="✦",FontSize=76,Foreground=BrushFrom("#D8D2FF"),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center}};heroRight.Children.Add(orb);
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
        void RebuildNames()
        {
            namesGrid.Children.Clear();
            int n=int.Parse(playerCountBox.SelectedItem?.ToString()??"2");
            nameBoxes=new ComboBox[n];
            for(int i=0;i<n;i++)
            {
                var w=new StackPanel{Margin=new Thickness(0,0,8,8)};
                w.Children.Add(Text($"OYUNCU {i+1}",10,Muted,true));
                var combo=new ComboBox
                {
                    IsEditable=true,
                    IsTextSearchEnabled=true,
                    ItemsSource=previousPlayerNames.ToList(),
                    Text=i==0?"ALİ":i==1?"OKTAY":$"OYUNCU {i+1}",
                    Height=40,
                    FontSize=14,
                    Padding=new Thickness(7),
                    Margin=new Thickness(0,2,0,0),
                    Background=BrushFrom("#17263A"),
                    Foreground=TextMain
                };
                combo.AddHandler(TextBox.TextChangedEvent,new TextChangedEventHandler((sender,args)=>
                {
                    if(sender is not TextBox edit) return;
                    var upper=NormalizePlayerName(edit.Text);
                    if(edit.Text!=upper)
                    {
                        int caret=edit.CaretIndex;
                        edit.Text=upper;
                        edit.CaretIndex=Math.Min(caret,edit.Text.Length);
                    }
                }));
                combo.SelectionChanged+=(sender,args)=>
                {
                    if(combo.SelectedItem is string selected) combo.Text=NormalizePlayerName(selected);
                };
                nameBoxes[i]=combo;
                w.Children.Add(combo);
                namesGrid.Children.Add(w);
            }
        }
        playerCountBox.SelectionChanged+=(s,e)=>RebuildNames();RebuildNames();
        left.Children.Add(Label("SORU SAYISI"));questionCountBox=new ComboBox{ItemsSource=new[]{"10","20","30","50","100"},SelectedItem="10",Height=40,FontSize=15,Margin=new Thickness(0,6,0,10),Background=BrushFrom("#17263A"),Foreground=TextMain};left.Children.Add(questionCountBox);
        left.Children.Add(Label("OYUN MODU"));var modeBox=new ComboBox{ItemsSource=new[]{"Klasik","Risk (2x puan)","Maraton","Zamana Karşı","Hayatta Kalma","Eleme","Takım","Turnuva","Özel"},SelectedItem=gameMode,Height=40,FontSize=15,Margin=new Thickness(0,6,0,0),Background=BrushFrom("#17263A"),Foreground=TextMain};modeBox.SelectionChanged+=(a,e)=>gameMode=modeBox.SelectedItem?.ToString()??"Klasik";left.Children.Add(modeBox);

        var right=new StackPanel();Grid.SetColumn(right,1);grid.Children.Add(right);
        right.Children.Add(Text("02  ·  KATEGORİLER",12,Accent,true));right.Children.Add(Text("Hangi konularda yarışmak istiyorsunuz?",17,TextMain,true));
        right.Children.Add(Text("Birden fazla kategori seçebilirsin. Seçim yapmazsan tüm konular kullanılır.",12,Muted,false));
        var cats=new WrapPanel{Margin=new Thickness(0,10,0,5)};categoryButtons.Clear();var allCats=bank.Select(x=>x.c).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x=>x).ToList();foreach(var c in allCats){var b=ActionButton(c,true);b.Tag=c;b.Height=34;b.FontSize=11;b.Padding=new Thickness(11,3,11,3);b.Margin=new Thickness(0,0,7,7);b.Click+=(s,e)=>{var key=(string)((Button)s!).Tag;if(!selectedCategories.Add(key))selectedCategories.Remove(key);RefreshCategoryButtons();};categoryButtons.Add(b);cats.Children.Add(b);}if(selectedCategories.Count==0)foreach(var c in allCats)selectedCategories.Add(c);
        var catScroll=new ScrollViewer{Content=cats,Height=122,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled};right.Children.Add(catScroll);RefreshCategoryButtons();
        var catFooter=new TextBlock{Text=$"{selectedCategories.Count} kategori seçili  ·  {bank.Count:N0} soru hazır",Foreground=Muted,FontSize=11,Margin=new Thickness(0,2,0,0)};right.Children.Add(catFooter);
        var start=ActionButton("▶   YARIŞMAYI BAŞLAT",true);
        start.Height=54; start.FontSize=16; start.Margin=new Thickness(18,8,18,10);
        start.Background=new LinearGradientBrush(ColorFrom("#18CBB8"),ColorFrom("#2878F0"),0);
        start.Foreground=BrushFrom("#071525"); start.FontWeight=FontWeights.Bold;
        start.Click+=(s,e)=>StartGame();
        Grid.SetRow(start,1); setupLayout.Children.Add(start);
    }

    Color ColorFrom(string c)=>(Color)ColorConverter.ConvertFromString(c);
    Border MetricCard(string title,string value,string sub,string icon){
        var b=new Border{Background=Panel,BorderBrush=BrushFrom("#34415E"),BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(16),Padding=new Thickness(18,15,18,15),Margin=new Thickness(0,0,12,0)};
        var g=new Grid();g.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});g.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
        var st=new StackPanel();st.Children.Add(Text(title,10,BrushFrom("#AEB9D2"),true));st.Children.Add(Text(value,25,TextMain,true));st.Children.Add(Text(sub,10,Muted,false));g.Children.Add(st);
        var i=Text(icon,28,Accent,true);i.VerticalAlignment=VerticalAlignment.Center;Grid.SetColumn(i,1);g.Children.Add(i);b.Child=g;return b;
    }
    void RefreshCategoryButtons(){foreach(var b in categoryButtons){bool on=selectedCategories.Contains((string)b.Tag);b.Background=on?BrushFrom("#5145A8"):Panel;b.Foreground=on?BrushFrom("#FFFFFF"):TextMain;b.BorderBrush=on?BrushFrom("#A99EFF"):BrushFrom("#34415E");b.BorderThickness=new Thickness(on?1.5:1);}}
    void ResetPlayerProgress()
    {
        if (MessageBox.Show("Oyuncu isimleri, skorlar, istatistikler, sanal bakiyeler, market envanterleri ve kazanılmış ödüller silinecek. Soru bankası ve soru kategorileri korunacak. Devam edilsin mi?", "Oyuncu verilerini sıfırla", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
        try
        {
            foreach (var file in new[] { playerNamesPath, dataPath, Path.Combine(dataDir,"player_stats.json"), Path.Combine(dataDir,"player_rewards.json"), Path.Combine(dataDir,"player_profiles.json"), economyPath })
                if (File.Exists(file)) File.Delete(file);
            previousPlayerNames.Clear(); stats.Clear(); playerRewards.Clear(); profiles.Clear(); playerBalances.Clear();
            SavePlayerNames(); SaveStats(); SavePlayerRewards(); SaveEconomy(); SaveProfiles();
            MessageBox.Show("Oyuncu ilerlemesi ve market verileri sıfırlandı. Soru bankası ve kategoriler korundu.", "Sıfırlama tamamlandı", MessageBoxButton.OK, MessageBoxImage.Information);
            ShowSettings();
        }
        catch (Exception ex) { MessageBox.Show("Sıfırlama tamamlanamadı: " + ex.Message, "Hata", MessageBoxButton.OK, MessageBoxImage.Error); }
    }

    void ShowSettings()
    {
        Root.Children.Clear();
        page=NewPage();
        page.Margin=new Thickness(22,16,22,22);
        Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});
        page.Children.Add(Header());
        page.Children.Add(TitleBlock("KİŞİSELLEŞTİR","Ayarlar","Daha sade, kolay bulunan ve bölümlere ayrılmış ayarlar."));

        void Section(string title,string description,Action<StackPanel> build)
        {
            var card=Card(); card.Margin=new Thickness(0,0,0,12); card.Padding=new Thickness(16);
            var stack=new StackPanel(); card.Child=stack;
            stack.Children.Add(Text(title,14,TextMain,true));
            stack.Children.Add(Text(description,11,Muted,false));
            var content=new StackPanel{Margin=new Thickness(0,8,0,0)};
            stack.Children.Add(content); page.Children.Add(card); build(content);
        }

        Section("OYUN TEMPOSU","Her oyuncunun cevap süresini belirle.",s=>{
            var times=new WrapPanel();
            foreach(int sec in new[]{10,15,20,25,0})
            {
                var b=ActionButton(sec==0?"SÜRESİZ":$"{sec} SN",secondsPerTurn==sec);
                b.Width=92;b.Height=36;b.FontSize=11;b.Margin=new Thickness(0,4,6,4);
                b.Click+=(a,e)=>{secondsPerTurn=sec;SavePreferences();ShowSettings();};
                times.Children.Add(b);
            }
            s.Children.Add(times);
        });

        Section("GÖRÜNÜM VE SES","Ekran temasını ve oyun seslerini yönet.",s=>{
            var themeRow=new WrapPanel();
            var night=ActionButton("GECE MODU",darkTheme);night.Width=132;night.Height=36;night.FontSize=11;night.Margin=new Thickness(0,4,6,4);
            night.Click+=(a,e)=>{darkTheme=true;SavePreferences();ApplyTheme();ShowSettings();};
            var day=ActionButton("GÜNDÜZ MODU",!darkTheme);day.Width=142;day.Height=36;day.FontSize=11;day.Margin=new Thickness(0,4,6,4);
            day.Click+=(a,e)=>{darkTheme=false;SavePreferences();ApplyTheme();ShowSettings();};
            themeRow.Children.Add(night);themeRow.Children.Add(day);s.Children.Add(themeRow);
            var toggles=new WrapPanel();
            AddToggle(toggles,"Ses efektleri",soundsEnabled,v=>soundsEnabled=v);
            AddToggle(toggles,"Son 5 saniye uyarısı",countdownSoundsEnabled,v=>countdownSoundsEnabled=v);
            AddToggle(toggles,"Arka plan müziği (hazır değil)",musicEnabled,v=>musicEnabled=v,false);
            s.Children.Add(toggles);
        });

        Section("PUANLAMA","Sıralama puanlarını ve final sorusu kuralını düzenle.",s=>{
            var finalToggle=new WrapPanel();AddToggle(finalToggle,"Final sorusu çift puan",doubleFinal,v=>doubleFinal=v);s.Children.Add(finalToggle);
            s.Children.Add(Text("İlk 10 sıra için verilecek puanlar",11,Muted,false));
            var pointGrid=new UniformGrid{Columns=5,Rows=2,Margin=new Thickness(0,4,0,8)};pointBoxes=new TextBox[10];
            for(int i=0;i<10;i++)
            {
                var wrap=new StackPanel{Margin=new Thickness(3)};
                wrap.Children.Add(Text($"{i+1}. sıra",10,Muted,true));
                var tb=InputBox(rankPoints[i].ToString());tb.Height=34;tb.HorizontalContentAlignment=HorizontalAlignment.Center;tb.FontSize=15;
                pointBoxes[i]=tb;wrap.Children.Add(tb);pointGrid.Children.Add(wrap);
            }
            s.Children.Add(pointGrid);
            var savePoints=ActionButton("PUANLARI KAYDET",false);savePoints.Height=36;savePoints.FontSize=11;
            savePoints.Click+=(a,e)=>{
                var vals=new int[10];
                for(int i=0;i<10;i++)if(!int.TryParse(pointBoxes[i].Text,out vals[i])||vals[i]<0||vals[i]>1000){MessageBox.Show("Puanlar 0 ile 1000 arasında tam sayı olmalı.");return;}
                rankPoints=vals;SavePreferences();MessageBox.Show("Sıralama puanları kaydedildi.");
            };
            s.Children.Add(savePoints);
        });

        Section("SORU HAVUZU","Kendi sorularını ekle; aynı soru ikinci kez kaydedilmez.",s=>{
            var customCategory=InputBox("Kategori (ör. Coğrafya)");customCategory.Margin=new Thickness(0,3,0,6);s.Children.Add(customCategory);
            var customQuestion=InputBox("Sorunu yaz (ör. Everest Dağı kaç metredir?)");customQuestion.Margin=new Thickness(0,0,0,6);s.Children.Add(customQuestion);
            var customAnswer=InputBox("Gerçek sayısal cevap");customAnswer.Margin=new Thickness(0,0,0,6);s.Children.Add(customAnswer);
            var addCustom=ActionButton("+ SORUYU EKLE",false);addCustom.Height=38;addCustom.FontSize=11;
            addCustom.Click+=(a,e)=>{
                if(string.IsNullOrWhiteSpace(customQuestion.Text)||!double.TryParse(customAnswer.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),out var answer)&&!double.TryParse(customAnswer.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out answer)){MessageBox.Show("Soru ve geçerli sayısal cevap gir.");return;}
                var category=string.IsNullOrWhiteSpace(customCategory.Text)?"Özel sorular":customCategory.Text.Trim();
                var q=new Question{c=category,q=customQuestion.Text.Trim(),a=answer};
                if(bank.Any(x=>QuestionKey(x)==QuestionKey(q))){MessageBox.Show("Bu soru havuzda zaten bulunuyor.");return;}
                bank.Add(q);
                try{var user=Path.Combine(dataDir,"questions.json");var temp=user+".tmp";File.WriteAllText(temp,JsonSerializer.Serialize(bank,new JsonSerializerOptions{WriteIndented=true}));File.Move(temp,user,true);selectedCategories.Add(category);MessageBox.Show("Soru kaydedildi. Yeni oyunda kategori olarak seçebilirsin.");}
                catch(Exception ex){bank.Remove(q);MessageBox.Show("Soru kaydedilemedi: "+ex.Message);}
            };
            s.Children.Add(addCustom);
        });

        Section("SANAL PARA VE OYUNCU BAKİYELERİ","Oyuncuların bakiyelerini görüntüle ve yönet. Değişiklikler kalıcı kaydedilir.",s=>{
            RenderEconomySettings(s);
        });

        Section("KAZANILAN ÖDÜLLER","Her oyuncunun ödülleri burada ayrı ayrı görünür; tek tek veya topluca silebilirsin.",s=>{
            RenderRewardInventory(s);
        });

        Section("OYUNCU VERİLERİNİ SIFIRLA","İsimleri, skorları, bakiyeleri ve market satın alımlarını temizler. Soru bankası ve kategoriler korunur.",s=>{
            var reset=ActionButton("OYUNCU VERİLERİNİ SIFIRLA",false); reset.Height=40; reset.FontSize=11; reset.Foreground=Brushes.White; reset.Background=BrushFrom("#B83B52"); reset.BorderBrush=reset.Background;
            reset.Click+=(a,e)=>ResetPlayerProgress(); s.Children.Add(reset);
        });

        Section("YEDEK VE GEÇMİŞ","Oyun verilerini koru ve soru geçmişini yönet.",s=>{
            var utilityRow=new WrapPanel();
            var backup=ActionButton("YEDEK OLUŞTUR",false);backup.Height=36;backup.FontSize=10;backup.Margin=new Thickness(0,3,6,3);backup.Click+=(a,e)=>ExportBackup();utilityRow.Children.Add(backup);
            var fav=ActionButton($"FAVORİLER ({favoriteQuestions.Count})",false);fav.Height=36;fav.FontSize=10;fav.Margin=new Thickness(0,3,6,3);fav.Click+=(a,e)=>MessageBox.Show(favoriteQuestions.Count==0?"Henüz favori soru yok.":string.Join("\n\n",favoriteQuestions),"Favori sorular");utilityRow.Children.Add(fav);
            var resetHistory=ActionButton("SORU GEÇMİŞİNİ SIFIRLA",false);resetHistory.Height=36;resetHistory.FontSize=10;resetHistory.Margin=new Thickness(0,3,6,3);resetHistory.Click+=(a,e)=>ResetUsedQuestions();utilityRow.Children.Add(resetHistory);
            s.Children.Add(utilityRow);
        });

        var back=ActionButton("← OYUN KURULUMUNA DÖN",true);back.Height=42;back.Margin=new Thickness(0,4,0,0);
        back.Click+=(a,e)=>{SavePreferences();ApplyTheme();ShowSetup();};page.Children.Add(back);
    }
    void RenderRewardInventory(Panel host)
    {
        host.Children.Clear();
        if(playerRewards.Count==0)
        {
            var empty=Card();empty.Padding=new Thickness(16);empty.Child=Text("Henüz kazanılmış ödül yok. Maç sonunda şampiyon çarkı çevirdiğinde ödüller burada görünecek.",12,Muted,false);host.Children.Add(empty);return;
        }
        foreach(var entry in playerRewards.OrderBy(x=>x.Key,StringComparer.CurrentCultureIgnoreCase).ToList())
        {
            var section=Card();section.Margin=new Thickness(0,0,0,10);section.Padding=new Thickness(14);
            var stack=new StackPanel();section.Child=stack;
            var head=new Grid();head.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});head.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
            head.Children.Add(Text("♛  "+entry.Key,15,TextMain,true));
            var clear=ActionButton("OYUNCU ÖDÜLLERİNİ TEMİZLE",false);clear.FontSize=10;clear.Height=32;Grid.SetColumn(clear,1);clear.Click+=(s,e)=>{
                if(MessageBox.Show(entry.Key+" oyuncusunun tüm ödülleri silinsin mi?","Ödül envanteri",MessageBoxButton.YesNo,MessageBoxImage.Warning)==MessageBoxResult.Yes){playerRewards.Remove(entry.Key);SavePlayerRewards();ShowSettings();}
            };head.Children.Add(clear);stack.Children.Add(head);
            stack.Children.Add(Text(entry.Value.Count+" kazanılmış ödül",10,Muted,false));
            var chips=new WrapPanel{Margin=new Thickness(0,6,0,0)};
            foreach(var reward in entry.Value.ToList())
            {
                var chip=new Border{Background=BrushFrom("#263454"),BorderBrush=BrushFrom("#5B65A0"),BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(9),Padding=new Thickness(9,6,5,6),Margin=new Thickness(0,0,7,7)};
                var row=new StackPanel{Orientation=Orientation.Horizontal};row.Children.Add(Text("✦ "+reward,11,BrushFrom("#E6E2FF"),true));
                var remove=ActionButton("×",false);remove.Width=27;remove.Height=25;remove.Padding=new Thickness(0);remove.Margin=new Thickness(7,0,0,0);remove.Click+=(s,e)=>{
                    if(playerRewards.TryGetValue(entry.Key,out var list)){list.Remove(reward);if(list.Count==0)playerRewards.Remove(entry.Key);SavePlayerRewards();ShowSettings();}
                };row.Children.Add(remove);chip.Child=row;chips.Children.Add(chip);
            }
            stack.Children.Add(chips);host.Children.Add(section);
        }
        var clearAll=ActionButton("TÜM OYUNCULARIN ÖDÜLLERİNİ SIFIRLA",false);clearAll.Margin=new Thickness(0,2,0,8);clearAll.Click+=(s,e)=>{
            if(MessageBox.Show("Bütün oyuncuların kazanılmış ödülleri kalıcı olarak silinsin mi?","Tüm ödülleri sıfırla",MessageBoxButton.YesNo,MessageBoxImage.Warning)==MessageBoxResult.Yes){playerRewards.Clear();SavePlayerRewards();ShowSettings();}
        };host.Children.Add(clearAll);
    }
    void AddToggle(Panel host,string label,bool value,Action<bool> set,bool enabled=true){var b=ActionButton($"{label}: {(value?"AÇIK":"KAPALI")}",value);b.IsEnabled=enabled;b.Height=36;b.FontSize=10;b.Padding=new Thickness(10,5,10,5);b.Margin=new Thickness(0,4,6,4);b.Click+=(s,e)=>{set(!value);SavePreferences();ShowSettings();};host.Children.Add(b);}
    void ShowLeaderboard(){LoadStats();Root.Children.Clear();page=NewPage();Root.Children.Add(page);page.Children.Add(Header());page.Children.Add(TitleBlock("EN İYİLER","Liderlik tablosu","Oyuncuların kalıcı yarışma istatistikleri."));var card=Card();page.Children.Add(card);var sp=new StackPanel();card.Child=sp;foreach(var x in stats.OrderByDescending(x=>x.Value.Points).Take(20))sp.Children.Add(Text($"{x.Key}   ·   {x.Value.Points} puan   ·   {x.Value.Wins} birincilik   ·   {x.Value.Games} oyun",16,TextMain,true));if(stats.Count==0)sp.Children.Add(Text("Henüz kayıt yok. İlk oyunu tamamla!",15,Muted,false));var b=ActionButton("← GERİ",true);b.Margin=new Thickness(0,16,0,0);b.Click+=(s,e)=>ShowSetup();sp.Children.Add(b);}

    void StartGame(){
        players=nameBoxes.Select((x,i)=>string.IsNullOrWhiteSpace(x.Text)?$"OYUNCU {i+1}":NormalizePlayerName(x.Text)).ToList();
        if(players.Distinct(StringComparer.OrdinalIgnoreCase).Count()!=players.Count)
        {
            MessageBox.Show("Aynı oyuncu adı bir maçta iki kez kullanılamaz. İsimleri kontrol et.","Oyuncu isimleri",MessageBoxButton.OK,MessageBoxImage.Warning);
            return;
        }
        foreach(var player in players)
            if(!previousPlayerNames.Contains(player,StringComparer.OrdinalIgnoreCase))
                previousPlayerNames.Add(player);
        previousPlayerNames=previousPlayerNames.Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x=>x,StringComparer.CurrentCultureIgnoreCase).ToList();
        SavePlayerNames();
        foreach(var player in players) EnsureProfile(player);
        SaveProfiles();
        if(!CollectPlayerBets()) return;
        economySettled=false;
        totalRounds=int.Parse(questionCountBox?.SelectedItem?.ToString()??"10");
        eliminatedPlayers.Clear(); teamAssignments.Clear();
        if(gameMode=="Maraton" || gameMode=="Hayatta Kalma" || gameMode=="Eleme")totalRounds=Math.Max(totalRounds,50);
        if(gameMode=="Zamana Karşı")secondsPerTurn=Math.Max(5,secondsPerTurn);
        if(gameMode=="Takım")
        {
            if(players.Count<4 || players.Count%2!=0){MessageBox.Show("Takım modu için 4, 6, 8 veya 10 oyuncu gerekir.");return;}
            for(int i=0;i<players.Count;i++)teamAssignments[i]=i%2;
        }
        var available=bank.Where(x=>selectedCategories.Contains(x.c)).ToList();
        if(available.Count==0){MessageBox.Show("Seçtiğiniz kategorilerde soru bulunamadı.");return;}
        var fresh=available.Where(q=>!usedQuestionKeys.Contains(QuestionKey(q))).ToList();
        if(fresh.Count==0){if(MessageBox.Show("Seçtiğiniz kategorilerde daha önce sorulmamış soru kalmadı. Soru geçmişini sıfırlayıp yeniden başlatmak ister misiniz?","Yeni soru kalmadı",MessageBoxButton.YesNo,MessageBoxImage.Information)!=MessageBoxResult.Yes)return;usedQuestionKeys.Clear();SaveUsedQuestions();fresh=available.ToList();}
        if(fresh.Count<totalRounds){if(MessageBox.Show($"Tekrar edilmemiş yalnızca {fresh.Count} soru kaldı. Aynı soruları tekrarlamamak için oyun {fresh.Count} soruyla başlatılsın mı?","Soru sayısı ayarlanıyor",MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes)return;totalRounds=fresh.Count;}
        gameQuestions=PickBalancedQuestions(fresh,totalRounds);scores=players.Select(_=>0).ToList();round=0;roundStarterOffset=0;ShowGame();LoadRound();
    }
    static string CategoryGroup(Question q)
    {
        var c=q.c??"";
        if(c.Contains("coğrafya",StringComparison.OrdinalIgnoreCase)||c.Contains("dünya",StringComparison.OrdinalIgnoreCase))return "COĞRAFYA";
        return c.Trim().ToUpper(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
    }
    static string QuestionStyle(Question q)
    {
        var t=(q.q??"").ToLower(System.Globalization.CultureInfo.GetCultureInfo("tr-TR"));
        if(t.Contains("yüzölçümü")||t.Contains("kilometrekare")||t.Contains("alanı"))return "ALAN";
        if(t.Contains("kaç kilometre")||t.Contains("uzunluğu"))return "MESAFE";
        if(t.Contains("kaç metre")||t.Contains("yüksekliği")||t.Contains("derinliği"))return "METRE";
        if(t.Contains("hangi yılda")||t.Contains("kaç yılında")||t.Contains("hangi yıl"))return "TARİH-YIL";
        if(t.Contains("kaç oyuncu")||t.Contains("kaç kişi")||t.Contains("kaç adet")||t.Contains("kaç tane"))return "ADET-SAYI";
        return QuestionKey(q);
    }
    List<Question> PickBalancedQuestions(List<Question> available,int count)
    {
        // Aynı kategori ve benzer soru kalıpları arasında en az yedi soruluk ara bırak.
        var remaining=available.OrderBy(_=>Random.Shared.Next()).ToList();
        var result=new List<Question>();
        var recentCategories=new Queue<string>();
        var recentStyles=new Queue<string>();
        while(result.Count<count && remaining.Count>0)
        {
            var eligible=remaining.Where(q=>!recentCategories.Contains(CategoryGroup(q))&&!recentStyles.Contains(QuestionStyle(q))).ToList();
            if(eligible.Count==0)
                eligible=remaining.Where(q=>!recentCategories.Contains(CategoryGroup(q))).ToList();
            if(eligible.Count==0)
            {
                // Kategori çeşitliliği mümkün değilse en uzun süredir görülmeyen gruptan devam et.
                var oldestCategory=remaining.Select(CategoryGroup).Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(c=>recentCategories.ToList().FindLastIndex(x=>string.Equals(x,c,StringComparison.OrdinalIgnoreCase)))
                    .First();
                eligible=remaining.Where(q=>string.Equals(CategoryGroup(q),oldestCategory,StringComparison.OrdinalIgnoreCase)).ToList();
            }
            var picked=eligible[Random.Shared.Next(eligible.Count)];
            result.Add(picked);remaining.Remove(picked);
            recentCategories.Enqueue(CategoryGroup(picked));if(recentCategories.Count>7)recentCategories.Dequeue();
            recentStyles.Enqueue(QuestionStyle(picked));if(recentStyles.Count>7)recentStyles.Dequeue();
        }
        foreach(var q in result)usedQuestionKeys.Add(QuestionKey(q));
        SaveUsedQuestions();
        return result;
    }

    void ShowGame(){Root.Children.Clear();page=NewPage();page.Background=new LinearGradientBrush(new GradientStopCollection{new GradientStop(ColorFrom("#17133D"),0),new GradientStop(ColorFrom("#172B55"),.55),new GradientStop(ColorFrom("#102E42"),1)},35);Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});page.Children.Add(Header());
        var headGrid=new Grid{Margin=new Thickness(0,8,0,16)};
        questionStage=new Border{CornerRadius=new CornerRadius(22),Padding=new Thickness(22),BorderThickness=new Thickness(2),BorderBrush=BrushFrom("#8B7CFF"),Background=new LinearGradientBrush(ColorFrom("#302B72"),ColorFrom("#155A86"),35),Effect=new System.Windows.Media.Effects.DropShadowEffect{Color=ColorFrom("#6B5CFF"),BlurRadius=24,ShadowDepth=0,Opacity=.45}};
        var questionContent=new StackPanel();
        roundText=Text("SORU",12,BrushFrom("#FFE28A"),true);questionContent.Children.Add(roundText);
        questionText=Text("",25,Brushes.White,true);questionText.Margin=new Thickness(0,8,0,8);questionContent.Children.Add(questionText);
        categoryText=Text("",12,BrushFrom("#C9E9FF"),true);questionContent.Children.Add(categoryText);
        questionStage.Child=questionContent;headGrid.Children.Add(questionStage);
        questionEffectGlyph=new TextBlock{Text="",FontSize=54,Opacity=.0,HorizontalAlignment=HorizontalAlignment.Right,VerticalAlignment=VerticalAlignment.Top,Margin=new Thickness(0,4,12,0),IsHitTestVisible=false,Effect=new System.Windows.Media.Effects.DropShadowEffect{BlurRadius=20,ShadowDepth=0,Opacity=.9}};
        headGrid.Children.Add(questionEffectGlyph);page.Children.Add(headGrid);
        var cols=new Grid();cols.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.3,GridUnitType.Star)});cols.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(.7,GridUnitType.Star)});page.Children.Add(cols);var pc=Card();pc.Padding=new Thickness(18);pc.Margin=new Thickness(0,0,10,0);Grid.SetColumn(pc,0);cols.Children.Add(pc);var p=new StackPanel();pc.Child=p;p.Children.Add(Text("CEVAP SIRASI",11,Accent,true));turnName=Text("",24,TextMain,true);p.Children.Add(turnName);timerText=Text("",24,Accent,true);p.Children.Add(timerText);p.Children.Add(Text("Tahminini gir. Cevaplar diğer oyunculardan gizlidir.",13,Muted,false));guessBox=InputBox("");guessBox.FontSize=22;guessBox.Height=48;guessBox.Margin=new Thickness(0,8,0,10);p.Children.Add(guessBox);submitButton=ActionButton("CEVABI KİLİTLE",true);submitButton.Click+=(s,e)=>SubmitGuess();p.Children.Add(submitButton);notice=Text("",13,Accent,true);p.Children.Add(notice);nextTurnButton=ActionButton("SIRADAKİ OYUNCU →",false);nextTurnButton.Visibility=Visibility.Collapsed;nextTurnButton.Margin=new Thickness(0,10,0,0);nextTurnButton.Click+=(s,e)=>NextTurn();p.Children.Add(nextTurnButton);rewardPanel=new StackPanel{Margin=new Thickness(0,12,0,0)};p.Children.Add(rewardPanel);var controlRow=new WrapPanel{Margin=new Thickness(0,8,0,0)};var pause=ActionButton("Ⅱ DURAKLAT",false);pause.Click+=(s,e)=>TogglePause(pause);controlRow.Children.Add(pause);var favorite=ActionButton("☆ FAVORİYE EKLE",false);favorite.Margin=new Thickness(8,0,0,0);favorite.Click+=(s,e)=>{var q=gameQuestions[round];var key=q.c+"|"+q.q;if(favoriteQuestions.Add(key)){SaveFavorites();favorite.Content="★ FAVORİDE";}else{favoriteQuestions.Remove(key);SaveFavorites();favorite.Content="☆ FAVORİYE EKLE";}};controlRow.Children.Add(favorite);
        var quit=ActionButton("⏻  OYUNDAN ÇIK",false);quit.Margin=new Thickness(8,0,0,0);
        quit.Click+=(s,e)=>{
            var answer=MessageBox.Show("Devam eden yarışmadan çıkmak istiyor musun?\n\nBu maçın tamamlanmamış sonuçları kaydedilmeyecek.","Yarışmadan çık",MessageBoxButton.YesNo,MessageBoxImage.Warning);
            if(answer!=MessageBoxResult.Yes)return;
            StopTimer();isPaused=false;RemoveActiveProfile();ShowSetup();
        };
        controlRow.Children.Add(quit);p.Children.Add(controlRow);
        var sc=Card();scoreCard=sc;sc.Padding=new Thickness(14);Grid.SetColumn(sc,1);cols.Children.Add(sc);var ss=new StackPanel();sc.Child=ss;ss.Children.Add(Text("PUAN TABLOSU",15,TextMain,true));scorePanel=Text("",14,Muted,false);ss.Children.Add(scorePanel);revealPanel=Card();revealPanel.Padding=new Thickness(14);revealPanel.Margin=new Thickness(0,14,0,0);revealPanel.Visibility=Visibility.Collapsed;page.Children.Add(revealPanel);
    }
    void TogglePause(Button button){if(turnTimer==null && secondsPerTurn>0 && !isPaused)return;if(!isPaused){turnTimer?.Stop();isPaused=true;button.Content="▶ DEVAM ET";notice!.Text="Oyun duraklatıldı.";guessBox!.IsEnabled=false;submitButton!.IsEnabled=false;}else{isPaused=false;button.Content="Ⅱ DURAKLAT";guessBox!.IsEnabled=true;submitButton!.IsEnabled=true;turnTimer?.Start();notice!.Text="Devam ediyor.";}}
    void LoadRound(){StopTimer();isPaused=false;if(round>=totalRounds || ((gameMode=="Hayatta Kalma" || gameMode=="Eleme") && eliminatedPlayers.Count>=players.Count-1)){FinishGame();return;}turn=0;roundStarter=(roundStarterOffset+round)%players.Count;guesses=Enumerable.Repeat<double?>(null,players.Count).ToList();var q=gameQuestions[round];questionText!.Text=q.q;categoryText!.Text=q.c.ToUpperInvariant();roundText!.Text=$"SORU {round+1} / {totalRounds}   ·   BU TUR BAŞLAYAN: {players[roundStarter]}"+(doubleFinal&&round==totalRounds-1?"   ·   FİNAL 2X":"");revealPanel!.Visibility=Visibility.Collapsed;if(scoreCard!=null)scoreCard.Visibility=((round+1)%5==0)?Visibility.Visible:Visibility.Collapsed;UpdateScores();ShowTurn();}
    void ShowTurn()
    {
        while(turn<players.Count && eliminatedPlayers.Contains((roundStarter+turn)%players.Count))turn++;
        if(turn>=players.Count){RevealRound();return;}
        int current=(roundStarter+turn)%players.Count;
        turnName!.Text=players[current]+(gameMode=="Takım"?(teamAssignments[current]==0?" · MAVİ TAKIM":" · TURUNCU TAKIM"):"");
        ShowActiveProfile(players[current]);
        ApplyTurnCosmetics(players[current]);
        RenderTurnRewards();guessBox!.Text="";guessBox.IsEnabled=true;submitButton!.IsEnabled=true;notice!.Text="";nextTurnButton!.Visibility=Visibility.Collapsed;StartTimer();}
    void ApplyTurnCosmetics(string playerName)
    {
        if(questionStage==null || questionEffectGlyph==null)return;
        var profile=EnsureProfile(playerName);
        var effect=MarketCatalog.FirstOrDefault(x=>x.Id==profile.EffectId);
        string id=profile.EffectId;
        var styles=id switch
        {
            "ef01" or "ef10" => ("🔥","#FF7A24","#642A24","🔥"),
            "ef02" or "ef08" => ("❄️","#67DFFF","#153E72","❄"),
            "ef03" => ("⚡","#FFE06B","#493C88","⚡"),
            "ef04" => ("🕸️","#D8B6FF","#38234F","✣"),
            "ef05" => ("💎","#7DF4FF","#214A83","◆"),
            "ef06" => ("🌌","#D2A4FF","#29144F","✦"),
            "ef07" => ("✨","#FFC66E","#604020","✧"),
            "ef09" => ("✦","#F8FFFF","#344B70","✦"),
            _ => (""," #8B7CFF","#302B72","")
        };
        questionStage.Background=new LinearGradientBrush(ColorFrom(styles.Item2.Trim()),ColorFrom(styles.Item3),35);
        questionStage.BorderBrush=BrushFrom(styles.Item2.Trim());
        questionStage.Effect=new System.Windows.Media.Effects.DropShadowEffect{Color=ColorFrom(styles.Item2.Trim()),BlurRadius=26,ShadowDepth=0,Opacity=.58};
        questionEffectGlyph.Text=styles.Item4;
        questionEffectGlyph.Foreground=BrushFrom(styles.Item2.Trim());
        questionEffectGlyph.Opacity=string.IsNullOrEmpty(styles.Item4)?0:.22;
        var glyphRotation=new RotateTransform(-12);questionEffectGlyph.RenderTransform=glyphRotation;
        glyphRotation.BeginAnimation(RotateTransform.AngleProperty,new DoubleAnimation(-12,12,TimeSpan.FromMilliseconds(id=="ef03"?240:850)){AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever});
        questionEffectGlyph.BeginAnimation(OpacityProperty,new DoubleAnimation(.12,.48,TimeSpan.FromMilliseconds(id=="ef03"?240:850)){AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever});
        questionStage.BeginAnimation(OpacityProperty,new DoubleAnimation(.94,1.0,TimeSpan.FromMilliseconds(id=="ef03"?260:780)){AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever});
        if(id=="ef00")
        {
            questionStage.Background=new LinearGradientBrush(ColorFrom("#302B72"),ColorFrom("#155A86"),35);
            questionStage.BorderBrush=BrushFrom("#8B7CFF");
            questionStage.BeginAnimation(OpacityProperty,null);
            questionEffectGlyph.BeginAnimation(OpacityProperty,null);
            questionEffectGlyph.Opacity=0;
        }
        if(effect.Id==null)questionEffectGlyph.Opacity=0;
    }
    void RenderTurnRewards(){
        if(rewardPanel==null)return;rewardPanel.Children.Clear();int playerIndex=(roundStarter+turn)%players.Count;string owner=players[playerIndex];
        if(!playerRewards.TryGetValue(owner,out var items)||items.Count==0){rewardPanel.Children.Add(Text("🔒 Bu oyuncunun kullanılabilir avantajı yok.",11,Muted,false));return;}
        rewardPanel.Children.Add(Text("🔒 SADECE SANA ÖZEL AVANTAJLAR",11,BrushFrom("#FFD783"),true));
        foreach(var reward in items.ToList()){var b=ActionButton(reward+"  ·  KULLAN",false);b.Margin=new Thickness(0,4,0,4);b.Click+=(s,e)=>UsePlayerReward(owner,reward);rewardPanel.Children.Add(b);}
    }
    void UsePlayerReward(string owner,string reward){
        if(!playerRewards.TryGetValue(owner,out var items)||!items.Remove(reward))return;int idx=(roundStarter+turn)%players.Count;string message="Ödül kullanıldı.";
        int Rival(){var rivals=Enumerable.Range(0,players.Count).Where(i=>i!=idx).ToList();if(rivals.Count==0)return -1;var choice=MessageBox.Show(players[rivals[0]]+" oyuncusuna uygulansın mı?\\n\\nEvet: uygula\\nHayır veya İptal: vazgeç","Rakip seçimi",MessageBoxButton.YesNoCancel,MessageBoxImage.Question);return choice==MessageBoxResult.Yes?rivals[0]:-1;}
        switch(reward){
            case "+2 PUAN":scores[idx]+=2;message="2 puan kazandın.";break;
            case "+5 PUAN":scores[idx]+=5;message="5 puan kazandın.";break;
            case "-5 PUAN":scores[idx]-=5;message="5 puan kaybettin.";break;
            case "RAKİP -2 PUAN":case "RAKİP -3 PUAN":{int target=Rival();if(target<0){items.Add(reward);message="İşlem iptal edildi; ödül envanterinde kaldı.";}else{int loss=reward.Contains("-3")?3:2;scores[target]-=loss;message=players[target]+" oyuncusundan "+loss+" puan düşüldü.";}break;}
            case "X2 PUAN":doubleNextRound.Add(idx);message="Bu soruda kazanacağın puan iki katına çıkacak.";break;
            case "PUAN TRANSFERİ":{int target=Rival();if(target<0){items.Add(reward);message="İşlem iptal edildi; ödül envanterinde kaldı.";}else{scores[idx]+=2;scores[target]-=2;message=players[target]+" oyuncusundan 2 puan aldın.";}break;}
            case "İPUCU":case "GÜÇLÜ İPUCU":{double a=gameQuestions[round].a;double step=reward=="İPUCU"?100:10;double low=Math.Floor(a/step)*step;message=$"Cevap {low:N0} ile {low+step:N0} arasında.";break;}
            case "SORU DEĞİŞTİRME":{var pool=bank.Where(q=>!usedQuestionKeys.Contains(QuestionKey(q))&&!gameQuestions.Take(round+1).Any(x=>QuestionKey(x)==QuestionKey(q))).ToList();if(pool.Count>0){var q=pool[Random.Shared.Next(pool.Count)];gameQuestions[round]=q;questionText!.Text=q.q;categoryText!.Text=q.c.ToUpperInvariant();message="Soru değiştirildi.";}else message="Yeni soru bulunamadı.";break;}
            case "+10 SANİYE":if(secondsPerTurn>0){timeLeft+=10;timerText!.Text=$"00:{timeLeft:00}";message="10 saniye eklendi.";}else message="Süre sınırsız olduğu için süre bonusu kullanılmadı.";break;
            default:message="Bu ödül artık çarkta bulunmuyor.";items.Add(reward);break;
        }
        if(items.Count==0)playerRewards.Remove(owner);SavePlayerRewards();RenderTurnRewards();UpdateScores();notice!.Text=message;
    }
    void StartTimer(){StopTimer();if(secondsPerTurn<=0){timerText!.Text="SÜRESİZ";return;}timeLeft=secondsPerTurn;timerText!.Text=$"00:{timeLeft:00}";turnTimer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(1)};turnTimer.Tick+=(s,e)=>{timeLeft--;timerText!.Text=$"00:{Math.Max(0,timeLeft):00}";if(timeLeft>0 && timeLeft<=5 && countdownSoundsEnabled)Sound("countdown.wav");if(timeLeft<=0){StopTimer();notice!.Text="Süre doldu. Cevap kilitlendi.";guessBox!.Text=string.IsNullOrWhiteSpace(guessBox.Text)?"0":guessBox.Text;SubmitGuess(true);}};turnTimer.Start();}
    void StopTimer(){if(turnTimer!=null){turnTimer.Stop();turnTimer=null;}}
    void SubmitGuess(bool timeout=false){if(!double.TryParse(guessBox!.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),out var value)&&!double.TryParse(guessBox.Text,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out value)){if(!timeout)MessageBox.Show("Lütfen geçerli bir sayı girin.");return;}StopTimer();int idx=(roundStarter+turn)%players.Count;guesses[idx]=value;guessBox.IsEnabled=false;submitButton!.IsEnabled=false;notice!.Text=$"{players[idx]} cevabını kilitledi.";Sound("lock.wav");if(turn<players.Count-1)nextTurnButton!.Visibility=Visibility.Visible;else RevealRound();}
    void NextTurn(){turn++;ShowTurn();}
    void RevealRound(){RemoveActiveProfile();StopTimer();Sound("reveal.wav");if(scoreCard!=null)scoreCard.Visibility=Visibility.Visible;double answer=gameQuestions[round].a;var ranked=players.Select((n,i)=>new { Name=n, Guess=guesses[i], Index=i }).Where(x=>x.Guess.HasValue && !eliminatedPlayers.Contains(x.Index)).Select(x=>new Result(x.Name,x.Guess!.Value,Math.Abs(x.Guess.Value-answer),x.Index)).OrderBy(x=>x.Diff).ToList();var pts=rankPoints;double? last=null;int rank=-1;foreach(var r in ranked){if(last==null||r.Diff!=last.Value)rank=ranked.IndexOf(r);r.Points=pts[Math.Min(rank,pts.Length-1)];if(doubleFinal&&round==totalRounds-1)r.Points*=2;if(gameMode.StartsWith("Risk",StringComparison.OrdinalIgnoreCase))r.Points*=2;if(doubleNextRound.Contains(r.Index))r.Points*=2;scores[r.Index]+=r.Points;last=r.Diff;}revealPanel!.Visibility=Visibility.Visible;var box=new StackPanel();revealPanel.Child=box;box.Children.Add(Text($"GERÇEK CEVAP: {answer:N2}",17,TextMain,true));foreach(var r in ranked)box.Children.Add(Text($"{ranked.IndexOf(r)+1}. {r.Name}: {r.Guess:N2}  (+{r.Points})",12,TextMain,true));var next=ActionButton(round==totalRounds-1?"ŞAMPİYONU GÖR 🏆":"SONRAKİ SORU →",true);next.Height=40;next.Margin=new Thickness(0,8,0,0);next.Click+=(s,e)=>{round++;LoadRound();};box.Children.Add(next);doubleNextRound.Clear();UpdateScores();}
    void UpdateScores(){if(scorePanel!=null)scorePanel.Text=string.Join("\n\n",players.Select((p,i)=>$"{p}     {scores[i]} puan"));if(scoreCard!=null)scoreCard.Visibility=((round+1)%5==0)?Visibility.Visible:Visibility.Collapsed;}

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

    Grid BuildPrizeWheel(out RotateTransform rotation){
        const double size=340, center=170, radius=151;
        var canvas=new Canvas{Width=size,Height=size,ClipToBounds=false};
        var palette=new[]{"#5B4BCE","#2879B8","#187F78","#A45C9B","#B47A37","#3E68A8","#6753A5","#287F92","#9A536F","#4D6A9B","#8A6A3D"};
        double sweep=360.0/wheelRewards.Length;
        for(int i=0;i<wheelRewards.Length;i++){
            double start=-90+i*sweep, end=start+sweep;
            Point P(double angle)=>new(center+radius*Math.Cos(angle*Math.PI/180),center+radius*Math.Sin(angle*Math.PI/180));
            var figure=new PathFigure{StartPoint=new Point(center,center),IsClosed=true};
            figure.Segments.Add(new LineSegment(P(start),true));
            figure.Segments.Add(new ArcSegment(P(end),new Size(radius,radius),0,false,SweepDirection.Clockwise,true));
            var geometry=new PathGeometry();geometry.Figures.Add(figure);
            canvas.Children.Add(new System.Windows.Shapes.Path{Data=geometry,Fill=BrushFrom(palette[i%palette.Length]),Stroke=BrushFrom("#FFF2CC"),StrokeThickness=2});
            double mid=(start+end)/2*Math.PI/180;
            var label=new TextBlock{Text=wheelRewards[i],Width=100,Height=32,TextAlignment=TextAlignment.Center,TextWrapping=TextWrapping.Wrap,FontSize=10,FontWeight=FontWeights.Bold,Foreground=BrushFrom("#FFFFFF"),Effect=new System.Windows.Media.Effects.DropShadowEffect{BlurRadius=3,ShadowDepth=1,Opacity=.7}};
            double lx=center+Math.Cos(mid)*92-50,ly=center+Math.Sin(mid)*92-16;
            Canvas.SetLeft(label,lx);Canvas.SetTop(label,ly);canvas.Children.Add(label);
        }
        var face=new Border{Width=size,Height=size,CornerRadius=new CornerRadius(size/2),Background=BrushFrom("#18243B"),BorderBrush=BrushFrom("#F6D58A"),BorderThickness=new Thickness(7),Child=canvas};
        rotation=new RotateTransform(0);face.RenderTransform=rotation;face.RenderTransformOrigin=new Point(.5,.5);
        var centerCap=new Border{Width=48,Height=48,CornerRadius=new CornerRadius(24),Background=BrushFrom("#F8D477"),BorderBrush=BrushFrom("#FFF8DF"),BorderThickness=new Thickness(3),Child=new TextBlock{Text="TA",FontSize=16,FontWeight=FontWeights.Black,Foreground=BrushFrom("#18243B"),HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center}};
        var pointer=new System.Windows.Shapes.Polygon{Points=new PointCollection{new Point(170,2),new Point(150,35),new Point(190,35)},Fill=BrushFrom("#FFF1B8"),Stroke=BrushFrom("#8A5A18"),StrokeThickness=2};
        var grid=new Grid{Width=size,Height=size};grid.Children.Add(face);grid.Children.Add(centerCap);grid.Children.Add(pointer);
        return grid;
    }

    void FinishGame(){StopTimer();ResolveTieBreak();SettlePlayerBets();Root.Children.Clear();page=NewPage();Root.Children.Add(new ScrollViewer{Content=page,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});page.Children.Add(Header());page.Children.Add(TitleBlock("YARIŞMA TAMAMLANDI","🏆 Şampiyon belli oldu!","Tebrikler! Sonuçlar kaydedildi."));var card=Card();page.Children.Add(card);var sp=new StackPanel();card.Child=sp;var sorted=players.Select((p,i)=>new{Name=p,Score=scores[i]}).OrderByDescending(x=>x.Score).ToList();for(int i=0;i<sorted.Count;i++){var r=sorted[i];sp.Children.Add(Text($"{(i==0?"🏆":"")}{i+1}. {r.Name}   ·   {r.Score} PUAN",20,i==0?Accent:TextMain,true));if(!stats.ContainsKey(r.Name))stats[r.Name]=new();stats[r.Name].Games++;stats[r.Name].Points+=r.Score;if(i==0)stats[r.Name].Wins++;}SaveStats();
        // Şampiyon ödül çarkı: kazanılan ödül sonraki maç için oyuncunun özel envanterine kaydedilir.
        var wheelCard=Card();wheelCard.Margin=new Thickness(0,16,0,0);var wheelStack=new StackPanel();wheelCard.Child=wheelStack;page.Children.Add(wheelCard);
        wheelStack.Children.Add(Text("🏆 ŞAMPİYONUN ÖDÜL ÇARKI",18,BrushFrom("#FFD783"),true));
        wheelStack.Children.Add(Text($"{sorted[0].Name} için {wheelRewards.Length} farklı, kullanılabilir ödülden biri. Ödül sonraki oyunda sahibinin sırası geldiğinde kullanılabilir.",12,Muted,false));
        var wheelVisual=BuildPrizeWheel(out var wheelRotation);wheelVisual.HorizontalAlignment=HorizontalAlignment.Center;wheelVisual.Margin=new Thickness(0,10,0,8);wheelStack.Children.Add(wheelVisual);
        var spin=ActionButton("🎯 ÇARKI ÇEVİR",true);spin.Height=48;wheelStack.Children.Add(spin);var wheelResult=Text("Henüz ödül kazanılmadı.",15,BrushFrom("#FFE1A0"),true);wheelResult.HorizontalAlignment=HorizontalAlignment.Center;wheelStack.Children.Add(wheelResult);
        spin.Click+=(s,e)=>{
            spin.IsEnabled=false;
            var winnerIndex=Random.Shared.Next(wheelRewards.Length);
            var segment=360.0/wheelRewards.Length;
            var centerAngle=-90.0+(winnerIndex+0.5)*segment;
            var current=wheelRotation.Angle%360.0;
            var delta=(((-90.0-centerAngle-current)%360.0)+360.0)%360.0;
            var target=wheelRotation.Angle+delta+360.0*6;
            var animation=new DoubleAnimation(wheelRotation.Angle,target,TimeSpan.FromSeconds(5.2)){
                EasingFunction=new CubicEase{EasingMode=EasingMode.EaseOut},
                FillBehavior=FillBehavior.Stop
            };
            animation.Completed+=(ts,te)=>{
                wheelRotation.BeginAnimation(RotateTransform.AngleProperty,null);
                wheelRotation.Angle=target;
                var prize=wheelRewards[winnerIndex];
                if(!playerRewards.ContainsKey(sorted[0].Name))playerRewards[sorted[0].Name]=new List<string>();
                playerRewards[sorted[0].Name].Add(prize);SavePlayerRewards();
                wheelResult.Text="🎉 "+sorted[0].Name+" kazandı: "+prize+" (sonraki oyunda envanterinde)";
                spin.Content="ÖDÜL KAZANILDI";
            };
            wheelRotation.BeginAnimation(RotateTransform.AngleProperty,animation);
        };
        try{var hist=Path.Combine(dataDir,"game_history.txt");File.AppendAllText(hist,$"{DateTime.Now:yyyy-MM-dd HH:mm} | {gameMode} | "+string.Join(", ",sorted.Select(x=>$"{x.Name}:{x.Score}"))+Environment.NewLine);}catch{}var again=ActionButton("RÖVANŞ / YENİ OYUN",true);again.Margin=new Thickness(0,18,0,0);again.Click+=(s,e)=>ShowSetup();sp.Children.Add(again);var board=ActionButton("LİDERLİK TABLOSU",false);board.Margin=new Thickness(0,8,0,0);board.Click+=(s,e)=>ShowLeaderboard();sp.Children.Add(board);}

    StackPanel NewPage()=>new(){Margin=new Thickness(24,20,24,26),VerticalAlignment=VerticalAlignment.Top};Border Card()=>new(){Background=Panel,BorderBrush=Muted,BorderThickness=new Thickness(1),CornerRadius=new CornerRadius(18),Padding=new Thickness(20)};StackPanel Header(){var r=new StackPanel{Orientation=Orientation.Horizontal,Margin=new Thickness(0,0,0,8)};r.Children.Add(new Border{Width=42,Height=42,CornerRadius=new CornerRadius(12),Background=Accent,Child=Text("TA",16,Bg,true),Margin=new Thickness(0,0,10,0)});var l=new StackPanel();l.Children.Add(Text("SAYI TAHMİN YARIŞMASI",10,Accent,true));l.Children.Add(Text("TAHMİN ARENASI 1.3",20,TextMain,true));r.Children.Add(l);return r;}
    StackPanel TitleBlock(string e,string t,string sub){var s=new StackPanel{Margin=new Thickness(0,8,0,12)};s.Children.Add(Text(e,10,Accent,true));s.Children.Add(Text(t,27,TextMain,true));s.Children.Add(Text(sub,13,Muted,false));return s;}
    TextBlock Label(string t)=>Text(t,11,Accent,true);TextBlock Text(string t,double z,Brush b,bool bold)=>new(){Text=t,FontSize=z,Foreground=b,FontWeight=bold?FontWeights.Bold:FontWeights.Normal,TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,3,0,3)};
    TextBox InputBox(string value)=>new(){Text=value,Height=38,FontSize=14,Padding=new Thickness(9),Background=BrushFrom(darkTheme?"#101D2D":"#F5F8FB"),Foreground=TextMain,BorderBrush=Muted};
    Button ActionButton(string label,bool primary){return new Button{Content=label,Height=44,FontSize=13,FontWeight=FontWeights.SemiBold,Foreground=primary?BrushFrom("#FFFFFF"):TextMain,Background=primary?Accent:Panel,BorderBrush=primary?Accent:BrushFrom("#34415E"),BorderThickness=new Thickness(1),Padding=new Thickness(14,8,14,8),Cursor=System.Windows.Input.Cursors.Hand};}
    record Question{public string c{get;set;}="";public string q{get;set;}="";public double a{get;set;}}
    class Result(string name,double guess,double diff,int index){public string Name=name;public double Guess=guess;public double Diff=diff;public int Index=index;public int Points;}
    class Preferences{public int Seconds{get;set;}=20;public bool Dark{get;set;}=true;public bool Sounds{get;set;}=true;public bool Music{get;set;}=false;public bool DoubleFinal{get;set;}=true;public bool CountdownSounds{get;set;}=true;public int[] RankPoints{get;set;}=new[]{5,4,3,2,1,0,0,0,0,0};}
    class PlayerStats{public int Points{get;set;}public int Wins{get;set;}public int Games{get;set;}}
}

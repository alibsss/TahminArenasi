using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;

namespace TahminArenasi;

public partial class MainWindow
{
    readonly string economyPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi", "player_wallets.json");
    readonly Dictionary<string, int> playerBalances = new(StringComparer.OrdinalIgnoreCase);
    readonly Dictionary<string, int> currentBets = new(StringComparer.OrdinalIgnoreCase);
    bool economySettled, soloWon;

    void LoadEconomy()
    {
        try
        {
            if (File.Exists(economyPath))
            {
                var loaded = JsonSerializer.Deserialize<Dictionary<string, int>>(File.ReadAllText(economyPath));
                if (loaded != null)
                    foreach (var item in loaded)
                        playerBalances[NormalizePlayerName(item.Key)] = Math.Max(0, item.Value);
            }
        }
        catch { playerBalances.Clear(); }

        foreach (var name in previousPlayerNames)
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 200;
        SaveEconomy();
    }

    void SaveEconomy()
    {
        try
        {
            Directory.CreateDirectory(dataDir);
            var temp = economyPath + ".tmp";
            File.WriteAllText(temp, JsonSerializer.Serialize(playerBalances, new JsonSerializerOptions { WriteIndented = true }));
            File.Move(temp, economyPath, true);
        }
        catch (Exception ex)
        {
            MessageBox.Show("Altın bakiyeleri kaydedilemedi: " + ex.Message);
        }
    }

    bool CollectPlayerBets()
    {
        currentBets.Clear();
        if (solo) return true;                            // tekli oyunda bahis yok
        var proposed = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var name in players)
        {
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 200;
            int balance = Math.Max(0, playerBalances[name]);
            int max = Math.Min(200, balance);
            var options = new List<int> { 0 };
            for (int amount = 10; amount <= max; amount += 10) options.Add(amount);

            var dialog = new Window
            {
                Title = "Büyük Ödül · " + name,
                Width = 410,
                Height = 265,
                WindowStartupLocation = WindowStartupLocation.CenterOwner,
                Owner = this,
                ResizeMode = ResizeMode.NoResize,
                Background = Bg
            };
            var panel = new StackPanel { Margin = new Thickness(22) };
            panel.Children.Add(Text(name + " · ALTIN BAKİYESİ", 12, Accent, true));
            panel.Children.Add(Text(balance.ToString("N0", CultureInfo.GetCultureInfo("tr-TR")) + " altın", 27, TextMain, true));
            panel.Children.Add(Text("Bu oyuna yatıracağın miktarı seç. Bahis yapmak zorunlu değil.", 12, Muted, false));
            var amountBox = new ComboBox
            {
                ItemsSource = options.Select(x => x == 0 ? "Bahis yapma (0 altın)" : x + " altın").ToList(),
                SelectedIndex = 0,
                Height = 38,
                Margin = new Thickness(0, 12, 0, 10),
                FontSize = 14
            };
            panel.Children.Add(amountBox);
            var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            var cancel = ActionButton("İPTAL", false);
            cancel.Width = 100;
            cancel.Click += (s, e) => dialog.DialogResult = false;
            var confirm = ActionButton("ONAYLA", true);
            confirm.Width = 110;
            confirm.Margin = new Thickness(8, 0, 0, 0);
            confirm.Click += (s, e) => dialog.DialogResult = true;
            buttons.Children.Add(cancel);
            buttons.Children.Add(confirm);
            panel.Children.Add(buttons);
            dialog.Content = panel;

            if (dialog.ShowDialog() != true) return false;
            int selected = amountBox.SelectedIndex <= 0 ? 0 : options[amountBox.SelectedIndex];
            proposed[name] = selected;
        }

        foreach (var item in proposed)
        {
            currentBets[item.Key] = item.Value;
            playerBalances[item.Key] = Math.Max(0, playerBalances[item.Key] - item.Value);
        }
        SaveEconomy();
        return true;
    }

    void SettlePlayerBets()
    {
        if (economySettled || players.Count == 0) return;
        economySettled = true;

        if (solo)
        {
            var me = players[0]; soloWon = scores[0] > scores.Skip(1).DefaultIfEmpty(-999).Max();
            if (soloWon) { int prize = Levels[soloLevel].Prize; playerBalances[me] = GoldOf(me) + prize; Record(me, new SyncOp { T = "mac", Bet = 0, Pay = prize }); }
            EndMatch(); return;
        }
        var ranking = players.Select((name, index) => new { Name = name, Score = scores[index] })
            .OrderByDescending(x => x.Score).ToList();

        for (int i = 0; i < ranking.Count; i++)
        {
            var name = ranking[i].Name;
            int bet = currentBets.TryGetValue(name, out var amount) ? amount : 0;
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 0;

            if (i == 0)
                playerBalances[name] += bet == 0 ? 50 : (int)Math.Round(bet * 2.5, MidpointRounding.AwayFromZero);
            else if (i == 1)
                playerBalances[name] += bet;
        }

        foreach (var name in players)
        {
            int bet = currentBets.TryGetValue(name, out var b) ? b : 0, place = ranking.FindIndex(x => x.Name == name);
            Record(name, new SyncOp { T = "mac", Bet = bet, Pay = place == 0 ? bet == 0 ? 50 : (int)Math.Round(bet * 2.5, MidpointRounding.AwayFromZero) : place == 1 ? bet : 0 });
        }
        EndMatch();
    }
    /// <summary>Yarım bırakılan maçın bahisleri geri verilir.</summary>
    void RefundBets() { foreach (var b in currentBets) playerBalances[b.Key] = GoldOf(b.Key) + b.Value; EndMatch(); }
    void EndMatch() { currentBets.Clear(); inMatch = false; SaveProfiles(); foreach (var name in players.Where(x => !IsBot(x))) _ = Sync(name); }

    void RenderEconomySettings(Panel host)
    {
        host.Children.Clear();
        foreach (var name in previousPlayerNames)
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 200;

        var ordered = playerBalances.OrderByDescending(x => x.Value)
            .ThenBy(x => x.Key, StringComparer.CurrentCultureIgnoreCase).ToList();

        var summary = Card();
        summary.Padding = new Thickness(14);
        var summaryStack = new StackPanel();
        summary.Child = summaryStack;
        summaryStack.Children.Add(Text("ALTIN LİDERLİK TABLOSU", 15, Accent, true));
        summaryStack.Children.Add(Text("Oyuncular ve bakiyeleri burada kalıcı olarak saklanır. Aynı isimle tekrar oynadığınızda kayıt geri gelir.", 11, Muted, false));
        host.Children.Add(summary);

        if (ordered.Count == 0)
        {
            summaryStack.Children.Add(Text("Henüz kayıtlı oyuncu yok. Oyuncular ilk kez oyuna katıldığında 200 altın ile oluşturulur.", 12, TextMain, false));
            return;
        }

        var grid = new Grid { Margin = new Thickness(0, 10, 0, 4) };
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(44) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(105) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(82) });
        for (int i = 0; i < ordered.Count; i++)
        {
            grid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            var item = ordered[i];
            var rank = Text((i + 1).ToString(), 13, Accent, true);
            var player = Text(item.Key, 13, TextMain, true);
            var balance = new TextBox
            {
                Text = item.Value.ToString(CultureInfo.InvariantCulture),
                Height = 34,
                Width = 92,
                HorizontalContentAlignment = HorizontalAlignment.Right,
                VerticalContentAlignment = VerticalAlignment.Center,
                Background = FieldBg,
                Foreground = TextMain,
                BorderBrush = Muted,
                Padding = new Thickness(6)
            };
            var save = ActionButton("KAYDET", false);
            save.Width = 76;
            save.Height = 32;
            save.FontSize = 10;
            if (IsLinked(item.Key)) { balance.IsEnabled = false; save.IsEnabled = false; save.Content = "ORTAK"; }   // ortak hesabın altını elle değiştirilemez
            save.Click += (s, e) =>
            {
                if (!int.TryParse(balance.Text, out int value) || value < 0)
                {
                    MessageBox.Show("Bakiye sıfır veya daha büyük bir tam sayı olmalı.");
                    return;
                }
                playerBalances[item.Key] = value;
                SaveEconomy();
                ShowSettings();
            };
            Grid.SetRow(rank, i); Grid.SetColumn(rank, 0); grid.Children.Add(rank);
            Grid.SetRow(player, i); Grid.SetColumn(player, 1); grid.Children.Add(player);
            Grid.SetRow(balance, i); Grid.SetColumn(balance, 2); grid.Children.Add(balance);
            Grid.SetRow(save, i); Grid.SetColumn(save, 3); grid.Children.Add(save);
        }
        summaryStack.Children.Add(grid);
        var reset = ActionButton("TÜM BAKİYELERİ 200 ALTIN YAP", false);
        reset.Height = 36;
        reset.Margin = new Thickness(0, 10, 0, 0);
        reset.Click += (s, e) =>
        {
            if (MessageBox.Show("Ortak hesabı olmayan oyuncuların bakiyeleri 200 altın olarak ayarlansın mı?", "Bakiyeleri düzenle", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
            foreach (var name in playerBalances.Keys.Where(x => !IsLinked(x)).ToList()) playerBalances[name] = 200;
            SaveEconomy();
            ShowSettings();
        };
        summaryStack.Children.Add(reset);
        SaveEconomy();
    }
}

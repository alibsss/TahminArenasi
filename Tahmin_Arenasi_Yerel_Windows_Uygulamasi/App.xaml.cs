using System.IO;
using System.Text;
using System.Windows;

namespace TahminArenasi;

public partial class App : Application
{
    public App()
    {
        DispatcherUnhandledException += (_, e) =>
        {
            WriteStartupError(e.Exception);
            MessageBox.Show(
                "Tahmin Arenası açılırken bir hata oluştu.\n\nHata kaydı: " + GetLogPath() +
                "\n\nAyrıntı:\n" + e.Exception.Message,
                "Tahmin Arenası - Açılış hatası",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            e.Handled = true;
        };

        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
        {
            if (e.ExceptionObject is Exception ex) WriteStartupError(ex);
            else WriteStartupError(new Exception(Convert.ToString(e.ExceptionObject) ?? "Bilinmeyen hata"));
        };

        TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            WriteStartupError(e.Exception);
            e.SetObserved();
        };
    }

    private static string GetLogPath() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "TahminArenasi", "startup-error.log");

    private static void WriteStartupError(Exception exception)
    {
        try
        {
            var path = GetLogPath();
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.AppendAllText(path,
                $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {exception}\n{new string('-', 70)}\n",
                Encoding.UTF8);
        }
        catch
        {
            // Error logging must never prevent the original exception from being reported.
        }
    }
}

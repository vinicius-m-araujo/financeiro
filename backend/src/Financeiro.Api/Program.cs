using Financeiro.Api;

var (app, appEnv) = FinanceiroHostFactory.Build(args);
Console.WriteLine($"Servidor .NET 10 rodando em http://localhost:{appEnv.Port} (bind: {appEnv.BindHost})");
app.Run();

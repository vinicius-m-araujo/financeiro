using System.Text.Json;
using Financeiro.Api;
using Financeiro.Domain;
using Xunit;

namespace Financeiro.Tests.Api;

public sealed class PatchValueTests
{
    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new PatchValueJsonConverterFactory() }
    };

    [Fact]
    public void Deserialize_DistinguishesOmittedNullAndSpecifiedValue()
    {
        const string json = """{"description":"Mercado","categoryId":null,"accountId":7}""";

        var request = JsonSerializer.Deserialize<UpdateTransactionRequest>(json, SerializerOptions);

        Assert.NotNull(request);
        Assert.Equal("Mercado", request.Description);
        Assert.True(request.CategoryId.IsSpecified);
        Assert.Null(request.CategoryId.Value);
        Assert.True(request.AccountId.IsSpecified);
        Assert.Equal(7L, request.AccountId.Value);
        Assert.False(request.CreditCardId.IsSpecified);
        Assert.False(request.Notes.IsSpecified);
    }

    [Fact]
    public void DomainErrors_ExposeSemanticCodesWithoutHttpStatus()
    {
        Assert.Equal("VALIDATION_ERROR", new ValidationError("Inválido").Code);
        Assert.Equal("NOT_FOUND", new NotFoundError("Não encontrado").Code);
        Assert.Equal("CONFLICT", new ConflictError("Conflito").Code);
    }
}

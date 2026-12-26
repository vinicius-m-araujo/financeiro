using System.Text.Json;
using System.Text.Json.Serialization;

namespace Financeiro.Api;

public readonly struct PatchValue<TValue>
{
    public bool IsSpecified { get; }
    public TValue? Value { get; }

    private PatchValue(bool isSpecified, TValue? value)
    {
        IsSpecified = isSpecified;
        Value = value;
    }

    public static PatchValue<TValue> Unspecified => default;

    public static PatchValue<TValue> FromValue(TValue? value) => new(true, value);
}

public sealed class PatchValueJsonConverterFactory : JsonConverterFactory
{
    public override bool CanConvert(Type typeToConvert) =>
        typeToConvert.IsGenericType && typeToConvert.GetGenericTypeDefinition() == typeof(PatchValue<>);

    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options)
    {
        var innerType = typeToConvert.GetGenericArguments()[0];
        var converterType = typeof(PatchValueJsonConverter<>).MakeGenericType(innerType);
        return (JsonConverter)Activator.CreateInstance(converterType)!;
    }

    private sealed class PatchValueJsonConverter<TValue> : JsonConverter<PatchValue<TValue>>
    {
        public override bool HandleNull => true;

        public override PatchValue<TValue> Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.Null)
                return PatchValue<TValue>.FromValue(default);

            var deserializedValue = JsonSerializer.Deserialize<TValue>(ref reader, options);
            return PatchValue<TValue>.FromValue(deserializedValue);
        }

        public override void Write(Utf8JsonWriter writer, PatchValue<TValue> patchValue, JsonSerializerOptions options)
        {
            if (!patchValue.IsSpecified)
            {
                writer.WriteNullValue();
                return;
            }
            JsonSerializer.Serialize(writer, patchValue.Value, options);
        }
    }
}

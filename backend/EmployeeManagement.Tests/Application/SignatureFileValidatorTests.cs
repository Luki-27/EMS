using EmployeeManagement.Application.Employees;
using FluentAssertions;

namespace EmployeeManagement.Tests.Application;

public class SignatureFileValidatorTests
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0];

    [Fact]
    public void Valid_png_is_accepted_and_extension_comes_from_content()
    {
        var result = SignatureFileValidator.Validate("sig.jpg", Png);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Be(".png");
    }

    [Fact]
    public void Valid_jpeg_is_accepted()
    {
        SignatureFileValidator.Validate("sig.jpeg", Jpeg).Value.Should().Be(".jpg");
    }

    [Fact]
    public void Executable_renamed_to_png_is_rejected()
    {
        var exe = new byte[] { 0x4D, 0x5A, 0x90, 0x00, 0, 0, 0, 0 };

        SignatureFileValidator.Validate("sig.png", exe).IsFailure.Should().BeTrue();
    }

    [Fact]
    public void Disallowed_extension_is_rejected_even_with_image_content()
    {
        SignatureFileValidator.Validate("sig.svg", Png).IsFailure.Should().BeTrue();
    }

    [Fact]
    public void Oversized_file_is_rejected()
    {
        var big = new byte[SignatureFileValidator.MaxBytes + 1];
        Png.CopyTo(big, 0);

        SignatureFileValidator.Validate("sig.png", big).Error.Message.Should().Contain("KB");
    }

    [Fact]
    public void Empty_file_is_rejected()
    {
        SignatureFileValidator.Validate("sig.png", []).IsFailure.Should().BeTrue();
    }
}

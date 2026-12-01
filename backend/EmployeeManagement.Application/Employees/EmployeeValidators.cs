using System.Text.RegularExpressions;
using FluentValidation;

namespace EmployeeManagement.Application.Employees;

internal static partial class PhoneNumber
{
    [GeneratedRegex(@"[\s\-().]")] private static partial Regex Separators();
    [GeneratedRegex(@"^\+?[0-9]{8,15}$")] private static partial Regex Valid();

    public static string Normalize(string value) => Separators().Replace(value.Trim(), "");
    public static bool IsValid(string value) => Valid().IsMatch(Normalize(value));
}

internal static class EmployeeRules
{
    public static IRuleBuilderOptions<T, string> Name<T>(this IRuleBuilder<T, string> rule, string label) =>
        rule.NotEmpty().WithMessage($"{label} is required.")
            .Length(2, 50).WithMessage($"{label} must be between 2 and 50 characters.");

    public static IRuleBuilderOptions<T, string> Phone<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().WithMessage("Phone number is required.")
            .Must(PhoneNumber.IsValid).WithMessage("Phone number is not valid.");

    public static IRuleBuilderOptions<T, string> NationalIdRule<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().WithMessage("National ID is required.")
            .Matches("^[A-Za-z0-9]{6,20}$").WithMessage("National ID must be 6-20 letters or digits.");

    public static IRuleBuilderOptions<T, DateOnly> DateOfBirthRule<T>(this IRuleBuilder<T, DateOnly> rule, TimeProvider time) =>
        rule.Must(d => d >= new DateOnly(1900, 1, 1) && d <= DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime).AddYears(-16))
            .WithMessage("Date of birth must be valid and the employee at least 16 years old.");

    public static IRuleBuilderOptions<T, string> EmailRule<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().WithMessage("Email is required.").EmailAddress().WithMessage("Email is not valid.").MaximumLength(256);

    public static IRuleBuilderOptions<T, string> RoleRule<T>(this IRuleBuilder<T, string> rule) =>
        rule.Must(r => Roles.All.Contains(r)).WithMessage("Role must be Admin or Employee.");

    public static IRuleBuilderOptions<T, string> PasswordRule<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().WithMessage("Password is required.")
            .MinimumLength(8).WithMessage("Password must be at least 8 characters.")
            .Matches("[A-Z]").WithMessage("Password must contain an uppercase letter.")
            .Matches("[a-z]").WithMessage("Password must contain a lowercase letter.")
            .Matches("[0-9]").WithMessage("Password must contain a digit.")
            .Matches("[^a-zA-Z0-9]").WithMessage("Password must contain a symbol.");
}

internal sealed class CreateEmployeeValidator : AbstractValidator<CreateEmployeeRequest>
{
    public CreateEmployeeValidator(TimeProvider time)
    {
        RuleFor(x => x.FirstName).Name("First name");
        RuleFor(x => x.LastName).Name("Last name");
        RuleFor(x => x.PhoneNumber).Phone();
        RuleFor(x => x.NationalId).NationalIdRule();
        RuleFor(x => x.DateOfBirth).DateOfBirthRule(time);
        RuleFor(x => x.Email).EmailRule();
        RuleFor(x => x.Role).RoleRule();
        RuleFor(x => x.Password).PasswordRule();
    }
}

internal sealed class UpdateEmployeeValidator : AbstractValidator<UpdateEmployeeRequest>
{
    public UpdateEmployeeValidator(TimeProvider time)
    {
        RuleFor(x => x.FirstName).Name("First name");
        RuleFor(x => x.LastName).Name("Last name");
        RuleFor(x => x.PhoneNumber).Phone();
        RuleFor(x => x.NationalId).NationalIdRule();
        RuleFor(x => x.DateOfBirth).DateOfBirthRule(time);
        RuleFor(x => x.Email).EmailRule();
        RuleFor(x => x.Role).RoleRule();
    }
}

internal sealed class ResetPasswordValidator : AbstractValidator<ResetPasswordRequest>
{
    public ResetPasswordValidator() => RuleFor(x => x.NewPassword).PasswordRule();
}

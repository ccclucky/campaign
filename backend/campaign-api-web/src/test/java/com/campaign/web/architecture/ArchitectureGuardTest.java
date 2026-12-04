package com.campaign.web.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;

/**
 * ArchUnit 架构守护测试：将 docs/architecture/invariants.md 中的后端铁律固化为机器硬拦截。
 */
@AnalyzeClasses(
        packages = "com.campaign",
        importOptions = ImportOption.DoNotIncludeTests.class
)
class ArchitectureGuardTest {

    @ArchTest
    static final ArchRule domainMustHaveZeroFrameworkDependencies = noClasses()
            .that().resideInAPackage("..domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "org.springframework..",
                    "com.baomidou..",
                    "org.apache.ibatis..",
                    "com.fasterxml.jackson..",
                    "jakarta.servlet..",
                    "java.sql.."
            );

    @ArchTest
    static final ArchRule applicationMustNotDependOnWebOrInfrastructure = noClasses()
            .that().resideInAPackage("..application..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "..web..",
                    "..infrastructure.."
            );

    @ArchTest
    static final ArchRule webControllersMustNotAccessMappersDirectly = noClasses()
            .that().resideInAPackage("..web.controller..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "..infrastructure.persistence.mapper..",
                    "com.baomidou.mybatisplus.."
            );

    @ArchTest
    static final ArchRule noFieldInjectionAllowed = noFields()
            .should().beAnnotatedWith(Autowired.class);

    @ArchTest
    static final ArchRule controllersMustNotBeTransactional = noMethods()
            .that().areDeclaredInClassesThat().areAnnotatedWith(RestController.class)
            .should().beAnnotatedWith(Transactional.class);
}

package com.stoma.config;

import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.List;

@Configuration
public class DataInitializer {
    @Bean
    CommandLineRunner initData(HospitalRepo hospitalRepo, DepartmentRepo deptRepo, SysUserRepo userRepo,
                               DictItemRepo dictRepo, PasswordEncoder encoder) {
        return args -> {
            if (hospitalRepo.count() == 0) {
                Hospital h = new Hospital();
                h.setName("重庆医科大学附属第一医院"); h.setLevel("三级甲等"); h.setAddress("重庆市渝中区袁家岗友谊路1号"); h.setPhone("023-68811360");
                hospitalRepo.save(h);
            }
            if (deptRepo.count() == 0) {
                Department d = new Department();
                d.setHospitalId(hospitalRepo.findAll().get(0).getId()); d.setName("肠外科"); d.setIntro("结直肠肿瘤与造口治疗专科"); d.setStatus("ACTIVE");
                deptRepo.save(d);
            }
            Long deptId = deptRepo.findAll().get(0).getId();
            if (userRepo.count() == 0) {
                SysUser head = new SysUser();
                head.setUsername("admin"); head.setPassword(encoder.encode("123456")); head.setRealName("王主任");
                head.setRole("HEAD"); head.setDeptId(deptId); head.setStatus("ACTIVE"); head.setMustChangePwd(false); head.setStaffNo("D001"); head.setTitle("科室负责人");
                userRepo.save(head);
                SysUser doc = new SysUser();
                doc.setUsername("doctor1"); doc.setPassword(encoder.encode("123456")); doc.setRealName("李护士");
                doc.setRole("DOCTOR"); doc.setDeptId(deptId); doc.setStatus("ACTIVE"); doc.setMustChangePwd(false); doc.setStaffNo("N001"); doc.setTitle("造口治疗师");
                userRepo.save(doc);
            }
            if (dictRepo.count() == 0) {
                dictRepo.saveAll(List.of(
                    dict("gender","男","M",1), dict("gender","女","F",2),
                    dict("stomaType","回肠造口","ILEOSTOMY",1), dict("stomaType","结肠造口","COLOSTOMY",2), dict("stomaType","泌尿造口","UROSTOMY",3),
                    dict("stomaNature","临时性","TEMPORARY",1), dict("stomaNature","永久性","PERMANENT",2),
                    dict("followupMode","电话随访","PHONE",1), dict("followupMode","网络随访","ONLINE",2), dict("followupMode","门诊随访","CLINIC",3),
                    dict("problemType","造口周围皮肤问题","SKIN",1), dict("problemType","造口出血","BLEEDING",2), dict("problemType","造口狭窄","STENOSIS",3), dict("problemType","饮食与生活指导","DIET",4)
                ));
            }
        };
    }
    private DictItem dict(String type, String label, String value, int sort) {
        DictItem d = new DictItem(); d.setType(type); d.setLabel(label); d.setValue(value); d.setSort(sort); d.setEnabled(true); return d;
    }
}

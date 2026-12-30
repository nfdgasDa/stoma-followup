package com.stoma.service;

import com.stoma.common.BizException;
import com.stoma.config.AuthContext;
import com.stoma.entity.*;
import com.stoma.repo.*;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class EduService {
    private final EduArticleRepo articleRepo;
    private final EduReadRepo readRepo;
    private final DischargeEduRepo dischargeRepo;
    private final PatientRepo patientRepo;
    private final LogService logService;
    public EduService(EduArticleRepo articleRepo, EduReadRepo readRepo, DischargeEduRepo dischargeRepo, PatientRepo patientRepo, LogService logService) {
        this.articleRepo = articleRepo; this.readRepo = readRepo; this.dischargeRepo = dischargeRepo; this.patientRepo = patientRepo; this.logService = logService;
    }
    public EduArticle save(EduArticle in) {
        if (in.getTitle() == null || in.getTitle().isBlank()) throw new BizException("标题必填");
        if (in.getContent() == null || in.getContent().isBlank()) throw new BizException("正文必填");
        EduArticle a = new EduArticle();
        a.setTitle(in.getTitle()); a.setCategory(in.getCategory()); a.setContent(in.getContent());
        a.setVideoUrl(in.getVideoUrl()); a.setSource(in.getSource());
        a.setStatus("DRAFT"); a.setPinned(false); a.setAuthorId(AuthContext.require().getId());
        a.setCreatedAt(LocalDateTime.now()); a.setUpdatedAt(LocalDateTime.now());
        EduArticle saved = articleRepo.save(a);
        logService.log("CREATE", "宣教文章:" + saved.getTitle(), "成功");
        return saved;
    }
    public EduArticle update(Long id, EduArticle in) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        if (in.getTitle() != null) a.setTitle(in.getTitle());
        if (in.getCategory() != null) a.setCategory(in.getCategory());
        if (in.getContent() != null) a.setContent(in.getContent());
        if (in.getVideoUrl() != null) a.setVideoUrl(in.getVideoUrl());
        if (in.getSource() != null) a.setSource(in.getSource());
        a.setUpdatedAt(LocalDateTime.now());
        logService.log("UPDATE", "宣教文章:" + a.getTitle(), "成功");
        return articleRepo.save(a);
    }
    public EduArticle publish(Long id) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        if ("PUBLISHED".equals(a.getStatus())) throw new BizException("文章已发布");
        a.setStatus("PUBLISHED"); a.setPublishedAt(LocalDateTime.now()); a.setUpdatedAt(LocalDateTime.now());
        logService.log("PUBLISH", "宣教文章:" + a.getTitle(), "成功");
        return articleRepo.save(a);
    }
    public EduArticle offline(Long id) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        a.setStatus("OFFLINE"); a.setPinned(false); a.setUpdatedAt(LocalDateTime.now());
        logService.log("OFFLINE", "宣教文章:" + a.getTitle(), "成功");
        return articleRepo.save(a);
    }
    public EduArticle pin(Long id) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        if (!"PUBLISHED".equals(a.getStatus())) throw new BizException("仅已发布文章可置顶");
        for (EduArticle p : articleRepo.findByPinnedTrue()) {
            if (!p.getId().equals(id)) { p.setPinned(false); articleRepo.save(p); }
        }
        a.setPinned(true); a.setUpdatedAt(LocalDateTime.now());
        logService.log("PIN", "宣教文章:" + a.getTitle(), "置顶");
        return articleRepo.save(a);
    }
    public void delete(Long id) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        logService.log("DELETE", "宣教文章:" + a.getTitle(), "成功");
        articleRepo.delete(a);
    }
    public List<EduArticle> patientList() { return articleRepo.findByStatusOrderByPinnedDescPublishedAtDesc("PUBLISHED"); }
    public EduArticle patientDetail(Long id, Long patientId) {
        EduArticle a = articleRepo.findById(id).orElseThrow(() -> new BizException("文章不存在"));
        if (!"PUBLISHED".equals(a.getStatus())) throw new BizException("文章未发布或已下架");
        readRepo.findByArticleIdAndPatientId(id, patientId).orElseGet(() -> {
            EduRead r = new EduRead(); r.setArticleId(id); r.setPatientId(patientId); r.setReadAt(LocalDateTime.now());
            return readRepo.save(r);
        });
        return a;
    }
    public DischargeEdu addDischarge(Long pid, DischargeEdu in) {
        Patient p = patientRepo.findById(pid).orElseThrow(() -> new BizException("患者不存在"));
        if (in.getContent() == null || in.getContent().isBlank()) throw new BizException("宣教内容必填");
        if (in.getMode() == null || in.getMode().isBlank()) throw new BizException("宣教方式必填");
        if (in.getRetellResult() == null || in.getRetellResult().isBlank()) throw new BizException("请选择复述结果");
        boolean reteach = "RETEACH".equals(in.getRetellResult()) || "需再宣教".equals(in.getRetellResult());
        if (reteach) {
            if (in.getRecheckPlan() == null || in.getRecheckPlan().isBlank()) throw new BizException("需再宣教须填写复评计划");
            if (in.getRecheckDate() == null) throw new BizException("需再宣教须填写复评日期");
        }
        SysUser u = AuthContext.require();
        in.setId(null); in.setPatientId(pid); in.setEducatorId(u.getId()); in.setEducatorName(u.getRealName());
        in.setTaughtAt(LocalDateTime.now()); in.setCreatedAt(LocalDateTime.now());
        in.setRetellResult(reteach ? "RETEACH" : "MASTERED");
        in.setRecheckDone(reteach ? false : null);
        DischargeEdu saved = dischargeRepo.save(in);
        logService.log("DISCHARGE_EDU", "患者:" + p.getName(), saved.getRetellResult());
        return saved;
    }
    public List<DischargeEdu> dischargeList(Long pid) { return dischargeRepo.findByPatientIdOrderByTaughtAtDesc(pid); }
    public List<DischargeEdu> reteachTodos() { return dischargeRepo.findByRetellResultAndRecheckDoneFalse("RETEACH"); }
    public DischargeEdu finishRecheck(Long id) {
        DischargeEdu d = dischargeRepo.findById(id).orElseThrow(() -> new BizException("记录不存在"));
        d.setRecheckDone(true); logService.log("RECHECK", "患者:" + d.getPatientId(), "完成再宣教复评");
        return dischargeRepo.save(d);
    }
}
